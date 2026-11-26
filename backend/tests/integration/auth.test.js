const request = require('supertest');
const express = require('express');
const authRoutes = require('../../src/routes/auth');
const { pool } = require('../../src/database/init');
const bcrypt = require('bcryptjs');

const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);

jest.mock('../../src/database/init', () => ({
  pool: {
    query: jest.fn()
  }
}));

describe('Black-Box Testing: Authentication (Login)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Valid Login: Generates JWT and returns 200', async () => {
    // Hash password to mock DB return
    const hashedPassword = await bcrypt.hash('password123', 10);
    
    pool.query.mockResolvedValueOnce({
      rows: [{
        id: 1,
        email: 'coach@persija.com',
        password: hashedPassword,
        role: 'pelatih',
        is_active: true,
        teams: [{ id: 1, name: 'Persija' }]
      }]
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'coach@persija.com',
        password: 'password123'
      });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user.email).toBe('coach@persija.com');
  });

  test('Account Suspension Check: Rejects login with 403 if is_active is false', async () => {
    const hashedPassword = await bcrypt.hash('password123', 10);
    
    pool.query.mockResolvedValueOnce({
      rows: [{
        id: 2,
        email: 'badactor@club.com',
        password: hashedPassword,
        role: 'medis',
        is_active: false, // SUSPENDED!
        teams: [{ id: 1, name: 'Club' }]
      }]
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'badactor@club.com',
        password: 'password123'
      });

    expect(res.status).toBe(403);
    expect(res.body.error).toContain('telah dinonaktifkan');
  });

  test('Invalid Credentials: Rejects login with 401 for wrong password', async () => {
    const hashedPassword = await bcrypt.hash('password123', 10);
    
    pool.query.mockResolvedValueOnce({
      rows: [{
        id: 1,
        email: 'coach@persija.com',
        password: hashedPassword,
        role: 'pelatih',
        is_active: true,
        teams: []
      }]
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'coach@persija.com',
        password: 'WRONGPASSWORD'
      });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid credentials');
  });
});
