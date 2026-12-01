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

jest.mock('../../src/utils/activityLogger', () => ({
  logActivity: jest.fn().mockResolvedValue(true)
}));

jest.mock('../../src/database/queries', () => ({
  getTeamOverview: jest.fn(),
  getAthleteById: jest.fn(),
  evaluateRecommendations: jest.fn(),
  generateTrainingRecommendations: jest.fn(),
  calculateAthleteStatus: jest.fn(),
  getExercises: jest.fn()
}));

const { pool } = require('../../src/database/init');
const queries = require('../../src/database/queries');

app.use('/api/dashboard', require('../../src/routes/dashboard'));
app.use('/api/athletes', require('../../src/routes/athletes'));
app.use('/api/recommendations', require('../../src/routes/recommendations'));

describe('Black-Box 2.4.2 B: Pengujian Alur Kerja Tim Pelatih', () => {
  const mockCoach = { id: 2, role: 'pelatih', teams: [{ id: 1, name: 'Persija' }] };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // B.1 Pengujian Dashboard & Status Representation
  test('B.1 Dashboard Display: Main dashboard returns active squad and valid SPK status classification', async () => {
    const mockSquad = [
      { id: 41, name: 'Ilija Spasojevic', position: 'Striker', status: 'Fit', spkScore: 78.5, fisikScore: 80, mentalScore: 75, tidurDurasi: 7.5 },
      { id: 42, name: 'Saddil Ramdani', position: 'Striker', status: 'Prima', spkScore: 92.0, fisikScore: 94, mentalScore: 90, tidurDurasi: 8.0 },
      { id: 43, name: 'Ramadhan Sananta', position: 'Striker', status: 'Cedera', spkScore: 0, fisikScore: 0, mentalScore: 0, tidurDurasi: 0 },
      { id: 44, name: 'Syahrian Abimanyu', position: 'Midfielder', status: 'Underperform', spkScore: 64.0, fisikScore: 60, mentalScore: 65, tidurDurasi: 6.0 },
      { id: 45, name: 'Rehab Player', position: 'Defender', status: 'Rehabilitasi', spkScore: 0, fisikScore: 0, mentalScore: 0, tidurDurasi: 0 }
    ];

    queries.getTeamOverview.mockResolvedValueOnce(mockSquad);

    const res = await request(app)
      .get('/api/dashboard/team/overview?teamId=1')
      .set('X-Mock-User', JSON.stringify(mockCoach));

    expect(res.status).toBe(200);
    expect(res.body.totalAthletes).toBe(5);

    // Verify status counts
    expect(res.body.statusDistribution).toEqual({
      Prima: 1,
      Fit: 1,
      Underperform: 1,
      Cedera: 1,
      Rehabilitasi: 1
    });

    // Verify UI Status mappings
    const primaAthlete = res.body.athletes.find(a => a.name === 'Saddil Ramdani');
    expect(primaAthlete.status).toBe('Prima'); // Mapped to Green in UI

    const injuredAthlete = res.body.athletes.find(a => a.name === 'Ramadhan Sananta');
    expect(injuredAthlete.status).toBe('Cedera'); // Mapped to Red in UI

    const underperformAthlete = res.body.athletes.find(a => a.name === 'Syahrian Abimanyu');
    expect(underperformAthlete.status).toBe('Underperform'); // Mapped to Yellow/Orange in UI
  });

  // B.2 Pengujian Pengambilan Keputusan: KPI Response Time < 3 seconds
  test('B.2 Decision-Making Response Time KPI: Dashboard overview executes in < 3000ms', async () => {
    // Generate simulated squad of 25 athletes
    const largeSquad = Array.from({ length: 25 }, (_, i) => ({
      id: i + 1,
      name: `Athlete ${i + 1}`,
      position: ['Striker', 'Midfielder', 'Defender', 'Goalkeeper'][i % 4],
      status: ['Prima', 'Fit', 'Underperform'][i % 3],
      spkScore: 70 + (i % 25),
      fisikScore: 75,
      mentalScore: 80,
      tidurDurasi: 8
    }));

    queries.getTeamOverview.mockResolvedValueOnce(largeSquad);

    const startTime = Date.now();
    const res = await request(app)
      .get('/api/dashboard/team/overview?teamId=1')
      .set('X-Mock-User', JSON.stringify(mockCoach));
    const duration = Date.now() - startTime;

    expect(res.status).toBe(200);
    expect(res.body.totalAthletes).toBe(25);

    // KPI verification: response duration MUST be strictly less than 3000ms (3 seconds)
    expect(duration).toBeLessThan(3000);
  });

  // B.3 Pengujian Rekomendasi Program Latihan: Mapped Metric
  test('B.3 Exercise Recommendation: Suggests targeted exercises matching weakest metric (e.g. balance)', async () => {
    queries.getAthleteById.mockResolvedValueOnce({
      id: 44,
      team_id: 1,
      name: 'Syahrian Abimanyu',
      position: 'Midfielder',
      status: 'Underperform'
    });

    queries.evaluateRecommendations.mockResolvedValueOnce([
      { rule_id: 1, recommendation_text: 'Tingkatkan stabilitas dan koordinasi core' }
    ]);

    // System identifies 'keseimbangan' (balance) as the weakest metric and returns mapped exercises
    queries.generateTrainingRecommendations.mockResolvedValueOnce({
      weakestStat: 'keseimbangan',
      exercises: [
        {
          id: 3,
          name: 'Plank & Single Leg Bosu Balance',
          type: 'Core',
          focus_area: 'Keseimbangan',
          mapped_metric: 'balance',
          intensity: 'Sedang'
        }
      ]
    });

    queries.calculateAthleteStatus.mockResolvedValueOnce({
      status: 'Underperform',
      spkScore: 64.0,
      fisikScore: 60.0,
      mentalScore: 70.0,
      tidurDurasi: 7.0
    });

    const res = await request(app)
      .get('/api/recommendations/athlete/44?teamId=1')
      .set('X-Mock-User', JSON.stringify(mockCoach));

    expect(res.status).toBe(200);
    expect(res.body.weakestStat).toBe('keseimbangan');
    expect(res.body.trainingSuggestions.length).toBeGreaterThan(0);
    
    // Verify mapped_metric / focus_area is linked to balance
    const exercise = res.body.trainingSuggestions[0];
    expect(exercise.mapped_metric.toLowerCase()).toBe('balance');
    expect(exercise.focus_area.toLowerCase()).toBe('keseimbangan');
  });

  // B.4 Pengujian Manajemen Skuad Administratif
  test('B.4 Administrative Squad Management: Deactivating athlete soft-deletes and removes from active squad', async () => {
    // 1. Tenant ownership verification returns athlete in team 1
    pool.query.mockResolvedValueOnce({ rows: [{ id: 41, team_id: 1 }] });
    // 2. Coach sends soft-delete request to deactivate athlete
    pool.query.mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 41 }] });

    const res = await request(app)
      .delete('/api/athletes/41?teamId=1')
      .set('X-Mock-User', JSON.stringify(mockCoach));

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Athlete moved to Recycle Bin successfully');

    // Verify soft-delete SQL: updates deleted_at timestamp and deleted_by user id
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE athletes SET deleted_at = NOW(), deleted_by = $1 WHERE id = $2 RETURNING id'),
      [2, '41']
    );
  });
});
