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
  },
  authorizeMedicalAccess: () => (req, res, next) => {
    if (['medis', 'admin', 'superadmin'].includes(req.user.role)) return next();
    return res.status(403).json({ error: 'Medical access only' });
  }
}));

jest.mock('../../src/database/init', () => {
  const mockPool = {
    query: jest.fn(),
    connect: jest.fn()
  };
  return { pool: mockPool };
});

jest.mock('../../src/utils/activityLogger', () => ({
  logActivity: jest.fn().mockResolvedValue(true)
}));

jest.mock('../../src/utils/notificationTrigger', () => ({
  triggerNotification: jest.fn().mockResolvedValue(true)
}));

// Mock queries helper
jest.mock('../../src/database/queries', () => ({
  createAssessment: jest.fn().mockResolvedValue(501),
  calculateAthleteStatus: jest.fn().mockResolvedValue({ status: 'Prima', spkScore: 88.5 }),
  getTeamOverview: jest.fn()
}));

const { pool } = require('../../src/database/init');
const queries = require('../../src/database/queries');

app.use('/api/assessments', require('../../src/routes/assessments'));
app.use('/api/settings', require('../../src/routes/settings'));
app.use('/api/injuries', require('../../src/routes/injuries'));

describe('Black-Box 2.4.2 A: Pengujian Alur Kerja Tim Medis', () => {
  const mockMedis = { id: 10, role: 'medis', teams: [{ id: 1, name: 'Persija' }] };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // A.1 Fungsionalitas Input Data
  test('A.1 Assessment Input: Medical staff inputs holistic data and triggers database persistence', async () => {
    // 1. Verify athlete check passes
    pool.query.mockResolvedValueOnce({ rows: [{ id: 42, team_id: 1 }] }); // Athlete check
    pool.query.mockResolvedValueOnce({ rows: [] }); // No existing assessment on date

    const payload = {
      athleteId: 42,
      date: '2026-11-09',
      weight: 72.5,
      notes: 'Tes kebugaran rutin pra-pertandingan',
      metrics: {
        'Fisik & BIA': {
          'Kecepatan (Sprint 30m) (Detik)': 4.1,
          'Kekuatan (1RM Squat) (Kg)': 125,
          'Daya Tahan (VO2 Max) (mL/kg/min)': 58,
          'InBody Score (0-100)': 88
        },
        'Mental & Tidur': {
          'Durasi Tidur (Jam)': 8,
          'Kualitas Tidur (1-10)': 9,
          'Motivasi (1-10)': 9,
          'Tingkat Stres (1-10)': 2
        }
      }
    };

    const res = await request(app)
      .post('/api/assessments?teamId=1')
      .set('X-Mock-User', JSON.stringify(mockMedis))
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Assessment created successfully');
    expect(res.body.assessmentId).toBe(501);

    // Verify createAssessment was invoked with exact payload
    expect(queries.createAssessment).toHaveBeenCalledWith(
      42,
      10,
      '2026-11-09',
      72.5,
      'Tes kebugaran rutin pra-pertandingan',
      payload.metrics
    );
  });

  // A.2 Fungsionalitas Konfigurasi SPK
  test('A.2 SPK Configuration: Medical staff updates threshold_prima and team standards', async () => {
    // Update team threshold settings (threshold_prima to 90)
    pool.query.mockResolvedValueOnce({ rowCount: 1 });

    const settingsUpdate = {
      thresholdPrima: 90,
      thresholdUnderperform: 72,
      weightFisik: 0.45,
      weightBia: 0.20,
      weightMental: 0.20,
      weightTidur: 0.15
    };

    const resSettings = await request(app)
      .put('/api/settings?teamId=1')
      .set('X-Mock-User', JSON.stringify(mockMedis))
      .send(settingsUpdate);

    expect(resSettings.status).toBe(200);
    expect(resSettings.body.message).toBe('Settings updated');
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE team_settings'),
      [90, 72, 0.45, 0.20, 0.20, 0.15, "1"]
    );

    // Update position benchmark standard (team_standards)
    pool.query.mockResolvedValueOnce({ rowCount: 1 });

    const standardUpdate = {
      position: 'Striker',
      metricName: 'Kecepatan (Sprint 30m) (detik)',
      standardValue: 3.95
    };

    const resStandard = await request(app)
      .put('/api/settings/standards?teamId=1')
      .set('X-Mock-User', JSON.stringify(mockMedis))
      .send(standardUpdate);

    expect(resStandard.status).toBe(200);
    expect(resStandard.body.message).toBe('Standard updated');
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO team_standards'),
      ["1", 'Striker', 'Kecepatan (Sprint 30m) (detik)', 3.95]
    );
  });

  // A.3 Fungsionalitas Manajemen Cedera (Override & RTP Initialization)
  test('A.3 Injury Management: Recording "Aktif" injury overrides athlete status to "Cedera" and initializes 5-stage RTP', async () => {
    // 1. Athlete check
    pool.query.mockResolvedValueOnce({ rows: [{ id: 43, name: 'Ramadhan Sananta', team_id: 1 }] });
    // 2. Insert injury_records
    pool.query.mockResolvedValueOnce({ rows: [{ id: 701 }] });
    // 3. Update athletes status to 'Cedera'
    pool.query.mockResolvedValueOnce({ rowCount: 1 });
    // 4. Insert rtp_protocols
    pool.query.mockResolvedValueOnce({ rows: [{ id: 801 }] });
    // 5-9. Insert 5 RTP milestones
    for (let i = 0; i < 5; i++) {
      pool.query.mockResolvedValueOnce({ rowCount: 1 });
    }

    const injuryPayload = {
      athleteId: 43,
      injuryType: 'Hamstring Tear Grade 2',
      severityLevel: 'Berat',
      status: 'Aktif',
      estimatedRecovery: '4-6 minggu',
      notes: 'Terjadi saat sprint pada latihan sesi pagi'
    };

    const res = await request(app)
      .post('/api/injuries?teamId=1')
      .set('X-Mock-User', JSON.stringify(mockMedis))
      .send(injuryPayload);

    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Injury recorded and RTP protocol initialized');
    expect(res.body.injuryId).toBe(701);
    expect(res.body.rtpId).toBe(801);

    // Verify athlete status was immediately forced to 'Cedera'
    expect(pool.query).toHaveBeenCalledWith(
      "UPDATE athletes SET status = $1 WHERE id = $2",
      ['Cedera', 43]
    );
  });
});
