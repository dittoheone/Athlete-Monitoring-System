const request = require('supertest');
const express = require('express');

const app = express();
app.use(express.json());

jest.mock('../../src/middleware/auth', () => ({
  authenticateToken: (req, res, next) => {
    const mockUser = req.header('X-Mock-User');
    if (mockUser) {
      req.user = JSON.parse(mockUser);
      return next();
    }
    return res.status(401).json({ error: 'Unauthorized' });
  },
  authorizeRole: (...roles) => (req, res, next) => {
    if (roles.includes(req.user.role)) return next();
    return res.status(403).json({ error: 'Forbidden' });
  }
}));

jest.mock('../../src/database/init', () => ({
  pool: {
    query: jest.fn()
  }
}));

const { pool } = require('../../src/database/init');
app.use('/api/athletes', require('../../src/routes/athletes'));
app.use('/api/assessments', require('../../src/routes/assessments'));

describe('White-Box 2.4.1 B.b: Pengujian Validasi Input', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Type Safety: Rejects non-numeric text input on numeric assessment metric', async () => {
    const mockMedis = { id: 1, role: 'medis', teams: [{ id: 1, name: 'Club A' }] };

    const res = await request(app)
      .post('/api/assessments')
      .set('X-Mock-User', JSON.stringify(mockMedis))
      .send({
        athleteId: 10,
        date: '2026-11-09',
        metrics: {
          'Fisik & BIA': {
            'Kecepatan (Sprint 30m) (Detik)': 'sangat-cepat' // Non-numeric string!
          }
        }
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('harus berupa angka numerik');
    expect(pool.query).not.toHaveBeenCalled();
  });

  test('Percentage Bounds: Rejects InBody / Fat percentage scores outside 0–100', async () => {
    const mockMedis = { id: 1, role: 'medis', teams: [{ id: 1, name: 'Club A' }] };

    const resOver = await request(app)
      .post('/api/assessments')
      .set('X-Mock-User', JSON.stringify(mockMedis))
      .send({
        athleteId: 10,
        date: '2026-11-09',
        metrics: {
          'Fisik & BIA': {
            'InBody Score (0-100)': 125 // Exceeds 100!
          }
        }
      });

    expect(resOver.status).toBe(400);
    expect(resOver.body.error).toContain('harus berada dalam rentang 0–100');

    const resUnder = await request(app)
      .post('/api/assessments')
      .set('X-Mock-User', JSON.stringify(mockMedis))
      .send({
        athleteId: 10,
        date: '2026-11-09',
        metrics: {
          'Fisik & BIA': {
            'Body Fat % (Opsional)': -5 // Less than 0!
          }
        }
      });

    expect(resUnder.status).toBe(400);
    expect(resUnder.body.error).toContain('harus berada dalam rentang 0–100');
  });

  test('Likert Scale Bounds: Rejects 1–10 metrics if value is out of bounds', async () => {
    const mockMedis = { id: 1, role: 'medis', teams: [{ id: 1, name: 'Club A' }] };

    const res = await request(app)
      .post('/api/assessments')
      .set('X-Mock-User', JSON.stringify(mockMedis))
      .send({
        athleteId: 10,
        date: '2026-11-09',
        metrics: {
          'Mental & Tidur': {
            'Kualitas Tidur (1-10)': 15 // Exceeds 10!
          }
        }
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('harus berada dalam rentang 1–10');
  });

  test('Athlete Position Validation: Rejects unallowed soccer positions', async () => {
    const mockCoach = { id: 1, role: 'pelatih', teams: [{ id: 1, name: 'Club A' }] };

    const res = await request(app)
      .post('/api/athletes')
      .set('X-Mock-User', JSON.stringify(mockCoach))
      .send({
        name: 'Player X',
        position: 'Point Guard' // Basketball position, not soccer!
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid position');
    expect(pool.query).not.toHaveBeenCalled();
  });

  test('Required Fields Validation: Rejects missing mandatory athlete fields', async () => {
    const mockCoach = { id: 1, role: 'pelatih', teams: [{ id: 1, name: 'Club A' }] };

    const res = await request(app)
      .post('/api/athletes')
      .set('X-Mock-User', JSON.stringify(mockCoach))
      .send({
        name: '' // Missing name
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Name and position are required');
  });
});
