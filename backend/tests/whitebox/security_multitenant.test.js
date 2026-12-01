const request = require('supertest');
const express = require('express');

// Setup minimal app with mocked auth and database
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

jest.mock('../../src/database/init', () => ({
  pool: {
    query: jest.fn()
  }
}));

const { pool } = require('../../src/database/init');
app.use('/api/athletes', require('../../src/routes/athletes'));
app.use('/api/assessments', require('../../src/routes/assessments'));
app.use('/api/injuries', require('../../src/routes/injuries'));

describe('White-Box 2.4.1 B.a: Pengujian Filter Multi-Tenant', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Query Level Filter: Athletes SELECT query includes WHERE team_id = [User Team ID]', async () => {
    const mockCoach = { id: 1, role: 'pelatih', teams: [{ id: 1, name: 'Persija' }] };
    pool.query.mockResolvedValueOnce({ rows: [{ id: 10, name: 'Bambang', team_id: 1 }] });

    const res = await request(app)
      .get('/api/athletes')
      .set('X-Mock-User', JSON.stringify(mockCoach));

    expect(res.status).toBe(200);
    expect(pool.query).toHaveBeenCalledTimes(1);

    // Verify SQL statement and parameterized team_id
    const executedSql = pool.query.mock.calls[0][0];
    const executedParams = pool.query.mock.calls[0][1];

    expect(executedSql).toContain('team_id = $1');
    expect(executedParams[0]).toBe(1);
  });

  test('Cross-Tenant Rejection: User of Team A is blocked from requesting Team B data via query params', async () => {
    const mockCoachA = { id: 1, role: 'pelatih', teams: [{ id: 1, name: 'Club A' }] };

    // Attempting to query athletes with teamId=2 (Club B)
    const res = await request(app)
      .get('/api/athletes?teamId=2')
      .set('X-Mock-User', JSON.stringify(mockCoachA));

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('Access denied to this team');

    // Crucial: Ensure NO database queries were executed for unauthorized tenant
    expect(pool.query).not.toHaveBeenCalled();
  });

  test('Tenant Isolation on Athlete Detail: IDOR attempt to view another team athlete is blocked', async () => {
    const mockCoachA = { id: 1, role: 'pelatih', teams: [{ id: 1, name: 'Club A' }] };
    
    // Athlete 999 belongs to team_id = 2, while coach only belongs to team_id = 1
    pool.query.mockResolvedValueOnce({ rows: [{ id: 999, name: 'Rival Player', team_id: 2 }] });

    const res = await request(app)
      .get('/api/athletes/999')
      .set('X-Mock-User', JSON.stringify(mockCoachA));

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('Access denied to this athlete');

    const executedSql = pool.query.mock.calls[0][0];
    const executedParams = pool.query.mock.calls[0][1];
    expect(executedSql).toContain('WHERE a.id = $1 AND a.deleted_at IS NULL');
    expect(executedParams).toEqual(['999']);
  });

  test('Tenant Isolation on Injury Creation: Reject injury record for athlete belonging to another team', async () => {
    const mockMedisA = { id: 2, role: 'medis', teams: [{ id: 1, name: 'Club A' }] };

    // DB returns empty check because athlete 55 belongs to team 2, not team 1
    pool.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .post('/api/injuries')
      .set('X-Mock-User', JSON.stringify(mockMedisA))
      .send({
        athleteId: 55,
        injuryType: 'Ankle Sprain',
        severityLevel: 'Sedang'
      });

    expect(res.status).toBe(403);
    expect(res.body.error).toContain('Access denied. Athlete not found in your team.');
  });
});
