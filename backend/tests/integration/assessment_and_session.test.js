const fs = require('fs');
const path = require('path');
const request = require('supertest');
const express = require('express');
const jwt = require('jsonwebtoken');

jest.mock('../../src/database/init', () => {
  const actual = jest.requireActual('../../src/database/init');
  return {
    pool: {
      query: jest.fn().mockResolvedValue({ rows: [] }),
      connect: jest.fn(),
    },
    splitSqlStatements: actual.splitSqlStatements,
  };
});

jest.mock('../../src/database/queries', () => ({
  createAssessment: jest.fn().mockResolvedValue(901),
  calculateAthleteStatus: jest.fn().mockResolvedValue({ status: 'Fit', spkScore: 80 }),
  getTeamOverview: jest.fn().mockResolvedValue([]),
}));

jest.mock('../../src/utils/activityLogger', () => ({
  logActivity: jest.fn().mockResolvedValue(true),
}));

const { pool, splitSqlStatements } = require('../../src/database/init');
const queries = require('../../src/database/queries');
const { SERVER_BOOT_ID, JWT_SECRET } = require('../../src/utils/config');
const { authenticateToken } = require('../../src/middleware/auth');
const { redirectApiBrowserNavigation } = require('../../src/server');
const assessmentRoutes = require('../../src/routes/assessments');
const dashboardRoutes = require('../../src/routes/dashboard');
const authRoutes = require('../../src/routes/auth');

const app = express();
app.use(express.json());
app.use('/api', redirectApiBrowserNavigation);
app.use('/api/auth', authRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

function createToken(bootId = SERVER_BOOT_ID, role = 'medis') {
  return jwt.sign(
    {
      id: 1,
      email: 'medis@test.com',
      role,
      teams: [{ id: 1, name: 'Tim Utama' }],
      bootId,
    },
    JWT_SECRET,
    {
      expiresIn: '1h',
      issuer: 'athlete-monitoring-system',
      audience: 'athlete-monitoring-users',
    }
  );
}

describe('Assessment System & Boot Session Verification', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    pool.query.mockImplementation((sql) => {
      if (typeof sql === 'string' && sql.includes('UPDATE users SET last_active')) {
        return Promise.resolve({ rows: [] });
      }
      return Promise.resolve({ rows: [] });
    });
  });

  test('Rejects JWT tokens signed during a previous server boot with 401 SESSION_INVALIDATED', async () => {
    const staleToken = createToken('previous-boot-id-1234');
    const res = await request(app)
      .get('/api/assessments/metrics/structure')
      .set('Authorization', `Bearer ${staleToken}`);

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('SESSION_INVALIDATED');
  });

  test('Accepts JWT tokens bound to current SERVER_BOOT_ID', async () => {
    const validToken = createToken(SERVER_BOOT_ID);
    const res = await request(app)
      .get('/api/assessments/metrics/structure')
      .set('Authorization', `Bearer ${validToken}`);

    expect(res.status).toBe(200);
    expect(res.body['Fisik & BIA']).toContain('Daya Tahan (VO2 Max) (mL/kg/min)');
  });

  test('POST /api/assessments allows admin, drops blank metrics, and normalizes VO2 metric names', async () => {
    const adminToken = createToken(SERVER_BOOT_ID, 'admin');
    pool.query.mockImplementation((sql) => {
      if (sql.includes('UPDATE users SET last_active')) return Promise.resolve({ rows: [] });
      if (sql.includes('FROM athletes')) return Promise.resolve({ rows: [{ id: 27, team_id: 1 }] });
      if (sql.includes('FROM assessments')) return Promise.resolve({ rows: [] });
      return Promise.resolve({ rows: [] });
    });

    const res = await request(app)
      .post('/api/assessments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        athleteId: 27,
        date: '2026-07-01T10:00:00.000Z',
        weight: '70.5',
        notes: 'Tes lengkap',
        metrics: {
          'Fisik & BIA': {
            'Daya Tahan (VO₂ Max) (mL/kg/min)': '58.5',
            'Body Fat % (Opsional)': '',
          },
        },
      });

    expect(res.status).toBe(201);
    expect(queries.createAssessment).toHaveBeenCalledWith(
      27,
      1,
      '2026-07-01',
      70.5,
      'Tes lengkap',
      {
        'Fisik & BIA': {
          'Daya Tahan (VO2 Max) (mL/kg/min)': 58.5,
        },
      }
    );
  });

  test('POST /api/assessments/bulk-import validates tenant access and preserves partial metrics without fake defaults', async () => {
    const medisToken = createToken(SERVER_BOOT_ID, 'medis');
    const mockClient = {
      query: jest.fn(),
      release: jest.fn(),
    };
    pool.connect.mockResolvedValueOnce(mockClient);

    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: 98, team_id: 2 }] }) // Athlete in unauthorized team 2
      .mockResolvedValueOnce({ rows: [{ id: 27, team_id: 1 }] }) // Athlete in authorized team 1
      .mockResolvedValueOnce({ rows: [] }) // No existing assessment on date
      .mockResolvedValueOnce({ rows: [{ id: 777 }] }) // Insert assessment
      .mockResolvedValueOnce({}) // Insert metric 1
      .mockResolvedValueOnce({}) // Update athlete status
      .mockResolvedValueOnce({}); // COMMIT

    const res = await request(app)
      .post('/api/assessments/bulk-import')
      .set('Authorization', `Bearer ${medisToken}`)
      .send({
        assessments: [
          {
            athleteId: 98,
            date: '2026-07-01',
            metrics: { 'Fisik & BIA': { 'InBody Score (0-100)': 85 } },
          },
          {
            athleteId: 27,
            date: 46204, // Excel serial date
            metrics: { 'Fisik & BIA': { 'InBody Score (0-100)': 0, 'Body Fat % (Opsional)': '' } },
          },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.summary.failedCount).toBe(1);
    expect(res.body.summary.successCount).toBe(1);
    expect(res.body.summary.errors[0].error).toContain('Akses ditolak');
  });

  test('GET /api/dashboard/athlete/:id/performance merges VO₂ Max and VO2 Max into one metric series', async () => {
    const token = createToken(SERVER_BOOT_ID, 'medis');
    pool.query.mockImplementation((sql) => {
      if (sql.includes('UPDATE users SET last_active')) return Promise.resolve({ rows: [] });
      if (sql.includes('FROM athletes')) return Promise.resolve({ rows: [{ id: 27, position: 'Goalkeeper', team_id: 1 }] });
      if (sql.includes('FROM assessments')) {
        return Promise.resolve({
          rows: [
            { date: '2026-05-13', metric_category: 'Fisik & BIA', metric_name: 'Daya Tahan (VO₂ Max) (mL/kg/min)', value: 50 },
            { date: '2026-06-22', metric_category: 'Fisik & BIA', metric_name: 'Daya Tahan (VO2 Max) (mL/kg/min)', value: 55 },
          ],
        });
      }
      if (sql.includes('FROM team_standards')) {
        return Promise.resolve({
          rows: [{ metric_name: 'Daya Tahan (VO2 Max) (mL/kg/min)', standard_value: 55 }],
        });
      }
      return Promise.resolve({ rows: [] });
    });

    const res = await request(app)
      .get('/api/dashboard/athlete/27/performance?category=Fisik+%26+BIA')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].metric).toBe('Daya Tahan (VO2 Max) (mL/kg/min)');
    expect(res.body[0].data).toHaveLength(2);
    expect(res.body[0].data[1].percentageChange).toBe(10);
  });

  test('GET /api/dashboard/athlete/:id/sleep warns for Durasi Tidur (Jam) < 7 and sets maxValue 12', async () => {
    const token = createToken(SERVER_BOOT_ID, 'medis');
    pool.query.mockImplementation((sql) => {
      if (sql.includes('UPDATE users SET last_active')) return Promise.resolve({ rows: [] });
      if (sql.includes('FROM athletes')) return Promise.resolve({ rows: [{ id: 27, position: 'Goalkeeper', team_id: 1 }] });
      if (sql.includes('FROM assessments')) return Promise.resolve({ rows: [{ id: 501, date: '2026-06-22' }] });
      if (sql.includes('FROM assessment_metrics')) {
        return Promise.resolve({
          rows: [
            { metric_name: 'Durasi Tidur (Jam)', value: 5.5 },
            { metric_name: 'Kualitas Tidur (1-10)', value: 6 },
          ],
        });
      }
      return Promise.resolve({ rows: [] });
    });

    const res = await request(app)
      .get('/api/dashboard/athlete/27/sleep')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.warning).toContain('kurang tidur');
    expect(res.body.metrics[0].maxValue).toBe(12);
    expect(res.body.metrics[1].maxValue).toBe(10);
  });

  test('splitSqlStatements preserves DO $$ blocks and parses entire database_seed.sql cleanly', () => {
    const seedPath = path.resolve(__dirname, '../../../database_seed.sql');
    const seedSql = fs.readFileSync(seedPath, 'utf8');
    const statements = splitSqlStatements(seedSql);

    expect(statements.length).toBeGreaterThan(3500);
    const doBlock = statements.find((s) => s.includes('DO $$'));
    expect(doBlock).toBeDefined();
    expect(doBlock).toContain('TRUNCATE TABLE');
    expect(doBlock).toContain('END $$');
    expect(seedSql).not.toContain('VO₂');
    expect(seedSql).not.toContain('Skor Stres (1-10)');
  });

  test('Direct browser navigation to /api and /api/dashboard redirects cleanly to /dashboard', async () => {
    const resApi = await request(app)
      .get('/api')
      .set('Accept', 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8')
      .set('Sec-Fetch-Dest', 'document')
      .set('Sec-Fetch-Mode', 'navigate');

    expect(resApi.status).toBe(302);
    expect(resApi.headers.location).toBe('/dashboard');

    const resDashboard = await request(app)
      .get('/api/dashboard')
      .set('Accept', 'text/html,application/xhtml+xml');

    expect(resDashboard.status).toBe(302);
    expect(resDashboard.headers.location).toBe('/dashboard');
  });

  test('Programmatic API requests (JSON / healthcheck / authenticated) are not redirected', async () => {
    const resHealth = await request(app)
      .get('/api/health')
      .set('Accept', '*/*');
    expect(resHealth.status).toBe(200);
    expect(resHealth.body.status).toBe('ok');

    const resJsonBypass = await request(app)
      .get('/api/health?json=1')
      .set('Accept', 'text/html');
    expect(resJsonBypass.status).toBe(200);

    const resUnauthorizedJson = await request(app)
      .get('/api/dashboard/team/overview')
      .set('Accept', 'application/json, text/plain, */*');
    expect(resUnauthorizedJson.status).toBe(401);
  });

  test('POST /api/auth/register requires admin authentication', async () => {
    const resUnauth = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test', email: 'test@example.com', password: 'password123', role: 'admin' });
    expect(resUnauth.status).toBe(401);

    const medisToken = createToken(SERVER_BOOT_ID, 'medis');
    const resNonAdmin = await request(app)
      .post('/api/auth/register')
      .set('Authorization', `Bearer ${medisToken}`)
      .send({ name: 'Test', email: 'test@example.com', password: 'password123', role: 'admin' });
    expect(resNonAdmin.status).toBe(403);
  });
});
