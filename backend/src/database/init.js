const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const config = require('../utils/config');
const logger = require('../utils/logger');

// Prefer discrete local PostgreSQL credentials when DATABASE_URL is empty/unset (e.g. Docker)
const useDatabaseUrl = Boolean(config.DATABASE_URL && config.DATABASE_URL.trim());
const requiresSsl = useDatabaseUrl && (
  config.DATABASE_URL.includes('neon.tech') ||
  config.DATABASE_URL.includes('sslmode=require') ||
  process.env.DB_SSL === 'true'
);

const poolConfig = useDatabaseUrl
  ? {
      connectionString: config.DATABASE_URL,
      ...(requiresSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    }
  : {
      host: config.DB_HOST,
      port: config.DB_PORT,
      database: config.DB_NAME,
      user: config.DB_USER,
      password: config.DB_PASSWORD,
    };

const pool = new Pool({
  ...poolConfig,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000,
});

pool.on('error', (err) => {
  logger.warn('Unexpected error on idle PostgreSQL client:', err?.message || err);
});

// Test connection
async function testConnection() {
  try {
    const client = await pool.connect();
    await client.query('SELECT NOW()');
    client.release();
    logger.info('✓ PostgreSQL connection established');
    return true;
  } catch (error) {
    logger.error('✗ PostgreSQL connection failed:', error.message);
    return false;
  }
}

async function initializeDatabase() {
  const client = await pool.connect();
  
  try {
    // Create tables
    await client.query(`
      CREATE TABLE IF NOT EXISTS teams (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        deleted_at TIMESTAMP DEFAULT NULL,
        deleted_by INTEGER DEFAULT NULL
      );
    `);
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('medis', 'pelatih', 'admin')),
        requires_password_change BOOLEAN DEFAULT FALSE,
        theme TEXT DEFAULT 'light',
        last_active TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        is_active BOOLEAN DEFAULT TRUE,
        photo_url TEXT DEFAULT '',
        deleted_at TIMESTAMP DEFAULT NULL,
        deleted_by INTEGER DEFAULT NULL
      );
    `);
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS user_teams (
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        team_id INTEGER REFERENCES teams(id) ON DELETE CASCADE,
        PRIMARY KEY (user_id, team_id)
      );
    `);
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS athletes (
        id SERIAL PRIMARY KEY,
        team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        position TEXT NOT NULL CHECK(position IN ('Striker', 'Midfielder', 'Defender', 'Goalkeeper')),
        status TEXT NOT NULL DEFAULT 'Fit' CHECK(status IN ('Prima', 'Fit', 'Underperform', 'Cedera', 'Rehabilitasi')),
        last_assessment_date DATE,
        date_of_birth DATE,
        photo_url TEXT DEFAULT '',
        deleted_at TIMESTAMP DEFAULT NULL,
        deleted_by INTEGER DEFAULT NULL,
        UNIQUE (name, team_id)
      );
    `);
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS assessments (
        id SERIAL PRIMARY KEY,
        athlete_id INTEGER NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE SET NULL,
        date DATE NOT NULL,
        weight_kg REAL,
        notes TEXT
      );
    `);
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS assessment_metrics (
        id SERIAL PRIMARY KEY,
        assessment_id INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
        metric_category TEXT NOT NULL,
        metric_name TEXT NOT NULL,
        value REAL NOT NULL
      );
    `);
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS exercise_library (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        focus_area TEXT NOT NULL,
        description TEXT,
        mapped_metric TEXT,
        frequency TEXT,
        intensity TEXT,
        time_duration TEXT,
        type_fitt TEXT,
        sets INTEGER,
        reps INTEGER,
        deleted_at TIMESTAMP DEFAULT NULL,
        deleted_by INTEGER DEFAULT NULL
      );
    `);
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS training_programs (
        id SERIAL PRIMARY KEY,
        athlete_id INTEGER NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
        exercise_id INTEGER NOT NULL REFERENCES exercise_library(id) ON DELETE CASCADE,
        frequency TEXT,
        intensity TEXT,
        time TEXT,
        type_fitt TEXT,
        volume TEXT,
        progression TEXT,
        sets INTEGER,
        reps INTEGER,
        deleted_at TIMESTAMP DEFAULT NULL,
        deleted_by INTEGER DEFAULT NULL
      );
    `);
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS criteria_weights (
        id SERIAL PRIMARY KEY,
        position TEXT NOT NULL,
        criteria_name TEXT NOT NULL,
        weight REAL NOT NULL
      );
    `);
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS recommendation_rules (
        id SERIAL PRIMARY KEY,
        priority INTEGER NOT NULL,
        trigger_condition TEXT NOT NULL,
        recommendation_text TEXT NOT NULL,
        UNIQUE(trigger_condition, recommendation_text)
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS injury_records (
        id SERIAL PRIMARY KEY,
        athlete_id INTEGER NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
        injury_type TEXT NOT NULL,
        severity_level TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Aktif',
        estimated_recovery TEXT,
        notes TEXT,
        date DATE NOT NULL DEFAULT CURRENT_DATE,
        deleted_at TIMESTAMP DEFAULT NULL,
        deleted_by INTEGER DEFAULT NULL
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS matches (
        id SERIAL PRIMARY KEY,
        team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
        opponent_name TEXT NOT NULL,
        match_date DATE NOT NULL,
        venue TEXT,
        competition TEXT,
        result_status TEXT,
        score TEXT
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS match_statistics (
        id SERIAL PRIMARY KEY,
        match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
        athlete_id INTEGER NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
        minutes_played INTEGER DEFAULT 0,
        goals INTEGER DEFAULT 0,
        assists INTEGER DEFAULT 0,
        shots_on_target INTEGER DEFAULT 0,
        key_passes INTEGER DEFAULT 0,
        tackles INTEGER DEFAULT 0,
        interceptions INTEGER DEFAULT 0,
        clearances INTEGER DEFAULT 0,
        yellow_cards INTEGER DEFAULT 0,
        red_cards INTEGER DEFAULT 0,
        rating REAL,
        UNIQUE(match_id, athlete_id)
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS team_standards (
        id SERIAL PRIMARY KEY,
        team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
        position TEXT NOT NULL,
        metric_name TEXT NOT NULL,
        standard_value REAL NOT NULL,
        UNIQUE(team_id, position, metric_name)
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS team_settings (
        id SERIAL PRIMARY KEY,
        team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE UNIQUE,
        threshold_prima REAL NOT NULL DEFAULT 85,
        threshold_underperform REAL NOT NULL DEFAULT 70,
        weight_fisik REAL NOT NULL DEFAULT 0.40,
        weight_bia REAL NOT NULL DEFAULT 0.25,
        weight_mental REAL NOT NULL DEFAULT 0.20,
        weight_tidur REAL NOT NULL DEFAULT 0.15,
        deleted_at TIMESTAMP DEFAULT NULL,
        deleted_by INTEGER DEFAULT NULL
      );
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS team_schedules (
        id SERIAL PRIMARY KEY,
        team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
        date TIMESTAMP NOT NULL,
        title TEXT NOT NULL,
        target TEXT NOT NULL,
        session_type TEXT NOT NULL,
        time_range TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMP DEFAULT NULL,
        deleted_by INTEGER DEFAULT NULL
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS support_tickets (
        id SERIAL PRIMARY KEY,
        ticket_type TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'resolved')),
        email TEXT NOT NULL,
        name TEXT NOT NULL,
        details JSONB DEFAULT '{}',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        resolved_at TIMESTAMP DEFAULT NULL
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS activity_logs (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        action TEXT NOT NULL,
        category TEXT NOT NULL,
        status TEXT NOT NULL,
        ip_address TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS workload_records (
        id SERIAL PRIMARY KEY,
        athlete_id INTEGER NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
        team_id INTEGER REFERENCES teams(id) ON DELETE CASCADE,
        date DATE NOT NULL,
        duration_minutes INTEGER NOT NULL,
        rpe INTEGER NOT NULL CHECK (rpe >= 1 AND rpe <= 10),
        workload INTEGER NOT NULL,
        session_type TEXT NOT NULL,
        notes TEXT,
        completed BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        team_id INTEGER REFERENCES teams(id) ON DELETE CASCADE,
        athlete_id INTEGER REFERENCES athletes(id) ON DELETE SET NULL,
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        alert_type VARCHAR(50) NOT NULL,
        priority VARCHAR(20) DEFAULT 'Normal',
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS rtp_protocols (
        id SERIAL PRIMARY KEY,
        injury_id INTEGER REFERENCES injury_records(id) ON DELETE CASCADE,
        athlete_id INTEGER REFERENCES athletes(id) ON DELETE CASCADE,
        current_stage INTEGER DEFAULT 1,
        status VARCHAR(50) DEFAULT 'In Progress',
        notes TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS rtp_milestones (
        id SERIAL PRIMARY KEY,
        rtp_protocol_id INTEGER REFERENCES rtp_protocols(id) ON DELETE CASCADE,
        stage_number INTEGER NOT NULL,
        stage_name VARCHAR(100) NOT NULL,
        criteria_description TEXT,
        medical_signoff BOOLEAN DEFAULT FALSE,
        medical_signoff_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
        medical_signoff_at TIMESTAMP WITH TIME ZONE,
        notes TEXT,
        completed_at TIMESTAMP WITH TIME ZONE
      );
    `);
    
    const tablesWithSoftDelete = ['teams', 'users', 'athletes', 'injury_records', 'exercise_library', 'training_programs', 'team_schedules'];
    for (const tbl of tablesWithSoftDelete) {
      await client.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP DEFAULT NULL;`);
      await client.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS deleted_by INTEGER DEFAULT NULL;`);
    }

    await client.query(`ALTER TABLE workload_records ADD COLUMN IF NOT EXISTS completed BOOLEAN DEFAULT FALSE;`);
    await client.query(`ALTER TABLE assessment_metrics ALTER COLUMN value TYPE REAL;`);

    // Ensure helpful lookup indexes exist
    await client.query(`CREATE INDEX IF NOT EXISTS idx_assessments_athlete_date ON assessments(athlete_id, date DESC);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_assessment_metrics_lookup ON assessment_metrics(assessment_id, metric_name);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_athletes_team_status ON athletes(team_id, status);`);

    // Idempotent data normalization for legacy metric names / categories
    await client.query(`UPDATE assessment_metrics SET metric_name = 'Daya Tahan (VO2 Max) (mL/kg/min)' WHERE metric_name = 'Daya Tahan (VO₂ Max) (mL/kg/min)';`);
    await client.query(`UPDATE assessment_metrics SET metric_category = 'Mental & Tidur' WHERE metric_name = 'Kepercayaan Diri (1-10)' AND metric_category <> 'Mental & Tidur';`);
    await client.query(`UPDATE recommendation_rules SET trigger_condition = REPLACE(trigger_condition, 'Skor Stres (1-10)', 'Tingkat Stres (1-10)') WHERE trigger_condition LIKE '%Skor Stres (1-10)%';`);

    logger.info(`✓ Database tables created (${useDatabaseUrl ? 'DATABASE_URL' : `${config.DB_HOST}:${config.DB_PORT}/${config.DB_NAME}`})`);

    // Auto-import full dataset from database_seed.sql on fresh or skeleton-only databases
    const seededFromSql = await seedFromSqlFileIfFresh(client);

    // Fallback minimal sample data if database_seed.sql was not used
    if (!seededFromSql) {
      await insertSampleData(client);
      await seedWorkloadsIfEmpty(client);
    }
    
  } catch (error) {
    logger.error('Error initializing database:', error);
    throw error;
  } finally {
    client.release();
  }
}

function splitSqlStatements(sql) {
  const statements = [];
  let current = '';
  let inSingleQuote = false;
  let dollarTag = null;
  let inLineComment = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (inLineComment) {
      current += ch;
      if (ch === '\n') inLineComment = false;
      continue;
    }

    if (!inSingleQuote && !dollarTag && ch === '-' && next === '-') {
      inLineComment = true;
      current += ch;
      continue;
    }

    if (!dollarTag && ch === "'") {
      current += ch;
      if (inSingleQuote && next === "'") {
        current += next;
        i++;
      } else {
        inSingleQuote = !inSingleQuote;
      }
      continue;
    }

    if (!inSingleQuote && ch === '$') {
      const rest = sql.slice(i);
      const tagMatch = rest.match(/^\$([A-Za-z0-9_]*)\$/);
      if (tagMatch) {
        const tag = tagMatch[0];
        if (!dollarTag) {
          dollarTag = tag;
        } else if (dollarTag === tag) {
          dollarTag = null;
        }
        current += tag;
        i += tag.length - 1;
        continue;
      }
    }

    if (!inSingleQuote && !dollarTag && ch === ';') {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = '';
      continue;
    }

    current += ch;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

async function seedFromSqlFileIfFresh(client) {
  let currentStmtIndex = -1;
  try {
    const seedCandidates = [
      path.resolve(__dirname, '../../database_seed.sql'),    // Docker /app/database_seed.sql
      path.resolve(__dirname, '../../../database_seed.sql'), // Local repo root/database_seed.sql
    ];
    const seedPath = seedCandidates.find((p) => fs.existsSync(p));
    if (!seedPath) {
      logger.warn('database_seed.sql not found in expected paths; falling back to sample seed.');
      return false;
    }

    const [usersRes, athletesRes, assessmentsRes, metricsRes] = await Promise.all([
      client.query('SELECT COUNT(*) as count FROM users'),
      client.query('SELECT COUNT(*) as count FROM athletes'),
      client.query('SELECT COUNT(*) as count FROM assessments'),
      client.query('SELECT COUNT(*) as count FROM assessment_metrics'),
    ]);

    const userCount = parseInt(usersRes.rows[0].count, 10);
    const athleteCount = parseInt(athletesRes.rows[0].count, 10);
    const assessmentCount = parseInt(assessmentsRes.rows[0].count, 10);
    const metricCount = parseInt(metricsRes.rows[0].count, 10);

    // Seed if DB is completely empty, only has skeleton, OR assessments exist with 0 metrics (failed prior import)
    const isFreshOrSkeletonOnly =
      userCount === 0 ||
      (athleteCount <= 4 && assessmentCount === 0 && metricCount === 0) ||
      (assessmentCount > 0 && metricCount === 0);

    if (!isFreshOrSkeletonOnly) {
      logger.info(`✓ Existing PostgreSQL data preserved (${athleteCount} athletes, ${assessmentCount} assessments, ${metricCount} metrics)`);
      return false;
    }

    logger.info(`Seeding PostgreSQL database from ${seedPath}...`);
    const seedSql = fs.readFileSync(seedPath, 'utf8');
    const statements = splitSqlStatements(seedSql);

    for (let i = 0; i < statements.length; i++) {
      currentStmtIndex = i;
      await client.query(statements[i]);
    }

    const [postAthletes, postAssessments, postMetrics] = await Promise.all([
      client.query('SELECT COUNT(*) as count FROM athletes'),
      client.query('SELECT COUNT(*) as count FROM assessments'),
      client.query('SELECT COUNT(*) as count FROM assessment_metrics'),
    ]);
    logger.info(`✓ Full dataset imported from database_seed.sql (${postAthletes.rows[0].count} athletes, ${postAssessments.rows[0].count} assessments, ${postMetrics.rows[0].count} metrics)`);
    return true;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    logger.error('Could not auto-seed from database_seed.sql:', {
      statementIndex: currentStmtIndex,
      message: err.message,
      code: err.code,
      detail: err.detail,
    });
    return false;
  }
}

async function insertSampleData(client) {
  // Check if users already exist
  const userCount = await client.query('SELECT COUNT(*) as count FROM users');
  if (parseInt(userCount.rows[0].count) > 0) {
    logger.info('✓ Sample data already exists');
    return;
  }
  
  // Get existing team or insert default team
  let teamId;
  const existingTeam = await client.query('SELECT id FROM teams WHERE name = $1 LIMIT 1', ['Tim Utama']);
  if (existingTeam.rows.length > 0) {
    teamId = existingTeam.rows[0].id;
  } else {
    const teamResult = await client.query(
      'INSERT INTO teams (name) VALUES ($1) RETURNING id',
      ['Tim Utama']
    );
    teamId = teamResult.rows[0].id;
  }
  
  // Insert users
  const hashedPassword = await bcrypt.hash('password123', 12);
  
  const medisRes = await client.query(
    `INSERT INTO users (name, email, password, role) 
     VALUES ($1, $2, $3, $4) RETURNING id`,
    ['Dr. Budi', 'medis@test.com', hashedPassword, 'medis']
  );
  const medisId = medisRes.rows[0].id;
  await client.query(
    `INSERT INTO user_teams (user_id, team_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [medisId, teamId]
  );
  
  const pelatihRes = await client.query(
    `INSERT INTO users (name, email, password, role) 
     VALUES ($1, $2, $3, $4) RETURNING id`,
    ['Coach Andi', 'pelatih@test.com', hashedPassword, 'pelatih']
  );
  const pelatihId = pelatihRes.rows[0].id;
  await client.query(
    `INSERT INTO user_teams (user_id, team_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [pelatihId, teamId]
  );
  
  const adminRes = await client.query(
    `INSERT INTO users (name, email, password, role) 
     VALUES ($1, $2, $3, $4) RETURNING id`,
    ['Admin Super', 'admin@test.com', hashedPassword, 'admin']
  );
  if (adminRes.rows[0]?.id) {
    await client.query(
      `INSERT INTO user_teams (user_id, team_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [adminRes.rows[0].id, teamId]
    );
  }
  
  // Insert sample athletes if not exists
  const athleteCount = await client.query('SELECT COUNT(*) as count FROM athletes WHERE team_id = $1', [teamId]);
  if (parseInt(athleteCount.rows[0].count) === 0) {
    const athletes = [
      ['Rafi Ahmad', 'Striker', 'Prima', '2025-10-10', '2000-01-01'],
      ['Dimas Setiawan', 'Midfielder', 'Fit', '2025-10-09', '2001-02-02'],
      ['Yoga Pratama', 'Defender', 'Fit', '2025-10-08', '2000-05-05'],
      ['Eko Saputra', 'Goalkeeper', 'Fit', '2025-10-10', '1999-12-12'],
    ];
    
    for (const athlete of athletes) {
      await client.query(
        `INSERT INTO athletes (team_id, name, position, status, last_assessment_date, date_of_birth) 
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (name, team_id) DO NOTHING`,
        [teamId, ...athlete]
      );
    }
  }
  
  // Insert sample exercises if empty
  const exCount = await client.query('SELECT COUNT(*) as count FROM exercise_library');
  if (parseInt(exCount.rows[0].count) === 0) {
    const exercises = [
      ['Sprint 100m', 'Cardio', 'Kecepatan', 'Latihan sprint jarak pendek'],
      ['Squat', 'Strength', 'Kekuatan Kaki', 'Latihan kekuatan otot kaki'],
      ['Plank', 'Core', 'Keseimbangan', 'Latihan stabilitas core'],
      ['Yoga Stretch', 'Flexibility', 'Fleksibilitas', 'Latihan peregangan'],
    ];
    
    for (const exercise of exercises) {
      await client.query(
        `INSERT INTO exercise_library (name, type, focus_area, description) 
         VALUES ($1, $2, $3, $4)`,
        exercise
      );
    }
  }
  
  // Insert default criteria weights
  const critCount = await client.query('SELECT COUNT(*) as count FROM criteria_weights');
  if (parseInt(critCount.rows[0].count) === 0) {
    const positions = ['Striker', 'Midfielder', 'Defender', 'Goalkeeper'];
    const criteria = [
      ['Kecepatan', 0.25],
      ['Kekuatan', 0.2],
      ['Daya Tahan', 0.2],
      ['Fleksibilitas', 0.15],
      ['Keseimbangan', 0.1],
      ['Kelincahan', 0.1],
    ];
    
    for (const position of positions) {
      for (const [name, weight] of criteria) {
        await client.query(
          `INSERT INTO criteria_weights (position, criteria_name, weight) 
           VALUES ($1, $2, $3)
           ON CONFLICT (position, criteria_name) DO NOTHING`,
          [position, name, weight]
        );
      }
    }
  }

  // Insert default team settings
  await client.query(`
    INSERT INTO team_settings (team_id, threshold_prima, threshold_underperform)
    VALUES ($1, 85, 70)
    ON CONFLICT (team_id) DO NOTHING
  `, [teamId]);

  // Insert default team standards (example)
  const defaultStandards = [
    ['Striker', 'Kecepatan (Sprint 30m) (detik)', 4.0],
    ['Striker', 'Kekuatan (1RM Squat) (kg)', 120],
    ['Striker', 'Daya Tahan (VO2 Max) (mL/kg/min)', 55],
    ['Striker', 'Kelincahan (Illinois) (detik)', 16.5],
    ['Striker', 'Keseimbangan (Y-Balance) (cm)', 90],
  ];

  for (const std of defaultStandards) {
    await client.query(`
      INSERT INTO team_standards (team_id, position, metric_name, standard_value)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (team_id, position, metric_name) DO NOTHING
    `, [teamId, ...std]);
  }
  
  logger.info('✓ Sample data inserted');
  logger.info('\nDefault credentials:');
  logger.info('Admin - Email: admin@test.com, Password: password123');
  logger.info('Medis - Email: medis@test.com, Password: password123');
  logger.info('Pelatih - Email: pelatih@test.com, Password: password123');
}

async function seedWorkloadsIfEmpty(client) {
  try {
    const countRes = await client.query('SELECT COUNT(*) as count FROM workload_records');
    if (parseInt(countRes.rows[0].count) > 0) return;

    const athletesRes = await client.query('SELECT id, team_id, name FROM athletes LIMIT 10');
    if (athletesRes.rows.length === 0) return;

    const today = new Date();
    // Generate 28 days of realistic workload for athletes
    for (const ath of athletesRes.rows) {
      // Let's give Rafi Ahmad a high Acute load so he shows up in Danger Zone (> 1.5) for illustration!
      const isDangerAthlete = ath.name.includes('Rafi');
      const isOverreaching = ath.name.includes('Dimas');

      for (let i = 28; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        
        let duration = 90;
        let rpe = 6; // base load 540

        if (i <= 7) {
          // Acute period (last 7 days)
          if (isDangerAthlete) {
            duration = 120; rpe = 9; // load 1080 -> acute will be much higher than chronic!
          } else if (isOverreaching) {
            duration = 100; rpe = 8; // load 800
          } else {
            duration = 80; rpe = 6; // load 480
          }
        } else {
          // Chronic period earlier days
          if (isDangerAthlete) {
            duration = 70; rpe = 6; // load 420
          } else if (isOverreaching) {
            duration = 80; rpe = 6; // load 480
          } else {
            duration = 80; rpe = 6; // load 480
          }
        }

        const workload = duration * rpe;
        await client.query(`
          INSERT INTO workload_records (athlete_id, team_id, date, duration_minutes, rpe, workload, session_type, notes)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        `, [ath.id, ath.team_id, dateStr, duration, rpe, workload, 'Latihan Fisik', 'Log otomatis sistem']);
      }
    }
    logger.info('✓ Sample ACWR workload records seeded');
  } catch (err) {
    logger.warn('Could not seed workload records:', err.message);
  }
}

module.exports = { pool, testConnection, initializeDatabase, splitSqlStatements };
