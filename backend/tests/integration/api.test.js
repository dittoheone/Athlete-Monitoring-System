const request = require('supertest');
const express = require('express');
const { authenticateToken } = require('../../src/middleware/auth');
const athleteRoutes = require('../../src/routes/athletes');
const { pool } = require('../../src/database/init');

// Create a minimal Express app for testing
const app = express();
app.use(express.json());

// Mock authenticateToken and authorizeRole middleware
jest.mock('../../src/middleware/auth', () => ({
  authenticateToken: (req, res, next) => {
    // Look for a mock user header
    const mockUser = req.header('X-Mock-User');
    if (mockUser) {
      req.user = JSON.parse(mockUser);
      return next();
    }
    return res.status(401).json({ error: 'Unauthorized' });
  },
  authorizeRole: (...roles) => (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    if (roles.includes(req.user.role)) return next();
    return res.status(403).json({ error: 'Forbidden' });
  }
}));

// Mock the database pool
jest.mock('../../src/database/init', () => ({
  pool: {
    query: jest.fn()
  }
}));

// Re-require auth so it uses the mocked version
app.use('/api/athletes', require('../../src/routes/athletes'));
app.use('/api/assessments', require('../../src/routes/assessments'));

describe('Black-Box Testing: API Security & Validation', () => {

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Multi-Tenant Security: Blocks access if Team ID does not match User Teams', async () => {
    // User belongs to Team A (ID: 1)
    const mockUser = { id: 1, role: 'Pelatih', teams: [{ id: 1, name: 'Team A' }] };

    // Requesting athletes for Team B (ID: 2)
    const res = await request(app)
      .get('/api/athletes?teamId=2')
      .set('X-Mock-User', JSON.stringify(mockUser));

    // The router should return 403 Forbidden because 2 is not in user's teams
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('Access denied to this team');
    
    // Ensure DB was NEVER queried!
    expect(pool.query).not.toHaveBeenCalled();
  });

  test('Data Validation: Blocks invalid request body on Create Athlete', async () => {
    // User belongs to Team A (ID: 1)
    const mockUser = { id: 1, role: 'pelatih', teams: [{ id: 1, name: 'Team A' }] };

    // Attempting to create an athlete with missing 'name'
    const res = await request(app)
      .post('/api/athletes?teamId=1')
      .set('X-Mock-User', JSON.stringify(mockUser))
      .send({
        position: 'Striker'
        // Missing name!
      });

    // Should return 400 Bad Request
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Name and position are required');
    
    expect(pool.query).not.toHaveBeenCalled();
  });

  test('Successful Fetch: Returns athletes when User Team matches requested Team', async () => {
    // User belongs to Team A (ID: 1)
    const mockUser = { id: 1, role: 'Pelatih', teams: [{ id: 1, name: 'Team A' }] };

    // Mock DB returning 2 athletes
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1, name: 'Budi' }, { id: 2, name: 'Andi' }] });

    const res = await request(app)
      .get('/api/athletes?teamId=1')
      .set('X-Mock-User', JSON.stringify(mockUser));

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(2);
    expect(res.body[0].name).toBe('Budi');

    // Ensure DB was actually called with Team ID 1
    expect(pool.query).toHaveBeenCalledTimes(1);
    expect(pool.query.mock.calls[0][1][0]).toBe(1); // The parameter should be parsed as integer teamId = 1
  });

  test('Assessment Validation: Rejects out of bounds metrics', async () => {
    // User belongs to Team A (ID: 1)
    const mockUser = { id: 1, role: 'medis', teams: [{ id: 1, name: 'Team A' }] };

    const res = await request(app)
      .post('/api/assessments?teamId=1')
      .set('X-Mock-User', JSON.stringify(mockUser))
      .send({
        athleteId: 1,
        date: "2025-10-15",
        metrics: {
          "Mental & Tidur": {
            "Kualitas Tidur (1-10)": 15 // Out of bounds!
          }
        }
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('harus berada dalam rentang 1–10');
  });

});
