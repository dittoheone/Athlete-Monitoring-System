const { Pool } = require('../backend/node_modules/pg');
const fs = require('fs');
const path = require('path');
const bcrypt = require('../backend/node_modules/bcryptjs');
require('../backend/node_modules/dotenv').config({ path: './backend/.env' });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

const TABLES_IN_ORDER = [
  'teams',
  'users',
  'user_teams',
  'athletes',
  'team_settings',
  'team_standards',
  'criteria_weights',
  'exercise_library',
  'training_programs',
  'assessments',
  'assessment_metrics',
  'injury_records',
  'rtp_protocols',
  'rtp_milestones',
  'matches',
  'match_statistics',
  'team_schedules',
  'workload_records',
  'support_tickets',
  'recommendation_rules',
  'notifications',
  'activity_logs'
];

function escapeSqlValue(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (typeof val === 'number') return val.toString();
  if (val instanceof Date) return `'${val.toISOString()}'`;
  if (typeof val === 'object') return `'${JSON.stringify(val).replace(/'/g, "''")}'::jsonb`;
  return `'${val.toString().replace(/'/g, "''")}'`;
}

async function exportDatabase() {
  console.log('Connecting to Neon database...');
  const defaultPasswordHash = await bcrypt.hash('password123', 12);
  
  let sql = `-- =====================================================================\n`;
  sql += `-- Athlete Monitoring System - Full Database Migration Dump\n`;
  sql += `-- Generated on ${new Date().toISOString()}\n`;
  sql += `-- Passwords for all accounts set to default: password123\n`;
  sql += `-- =====================================================================\n\n`;

  // 1. Ensure all schema columns exist
  sql += `-- 1. Ensure all schema columns exist before importing\n`;
  sql += `ALTER TABLE IF EXISTS users ADD COLUMN IF NOT EXISTS last_active TIMESTAMP DEFAULT CURRENT_TIMESTAMP;\n`;
  sql += `ALTER TABLE IF EXISTS users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;\n`;
  sql += `ALTER TABLE IF EXISTS users ADD COLUMN IF NOT EXISTS photo_url TEXT DEFAULT '';\n`;
  sql += `ALTER TABLE IF EXISTS athletes ADD COLUMN IF NOT EXISTS photo_url TEXT DEFAULT '';\n`;
  sql += `ALTER TABLE IF EXISTS match_statistics ADD COLUMN IF NOT EXISTS shots_on_target INTEGER DEFAULT 0;\n`;
  sql += `ALTER TABLE IF EXISTS match_statistics ADD COLUMN IF NOT EXISTS key_passes INTEGER DEFAULT 0;\n`;
  sql += `ALTER TABLE IF EXISTS match_statistics ADD COLUMN IF NOT EXISTS tackles INTEGER DEFAULT 0;\n`;
  sql += `ALTER TABLE IF EXISTS match_statistics ADD COLUMN IF NOT EXISTS interceptions INTEGER DEFAULT 0;\n`;
  sql += `ALTER TABLE IF EXISTS match_statistics ADD COLUMN IF NOT EXISTS clearances INTEGER DEFAULT 0;\n`;
  sql += `ALTER TABLE IF EXISTS team_schedules ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;\n`;
  sql += `ALTER TABLE IF EXISTS team_schedules ADD COLUMN IF NOT EXISTS deleted_by INTEGER;\n`;
  sql += `ALTER TABLE IF EXISTS workload_records ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;\n`;
  sql += `ALTER TABLE IF EXISTS workload_records ADD COLUMN IF NOT EXISTS completed BOOLEAN DEFAULT FALSE;\n`;
  sql += `ALTER TABLE IF EXISTS assessment_metrics ALTER COLUMN value TYPE REAL;\n\n`;

  // 2. Clean existing sample data
  sql += `-- 2. Clean existing sample data (safe across any PostgreSQL version)\n`;
  sql += `DO $$\nDECLARE\n  tbl TEXT;\nBEGIN\n  FOREACH tbl IN ARRAY ARRAY[\n`;
  sql += TABLES_IN_ORDER.slice().reverse().map(t => `    '${t}'`).join(',\n');
  sql += `\n  ]\n  LOOP\n    IF to_regclass(format('public.%I', tbl)) IS NOT NULL THEN\n`;
  sql += `      EXECUTE format('TRUNCATE TABLE %I RESTART IDENTITY CASCADE', tbl);\n`;
  sql += `    END IF;\n  END LOOP;\nEND $$;\n\n`;

  // 3. Insert data table by table
  sql += `-- 3. Insert real production/development dataset\n`;
  for (const tableName of TABLES_IN_ORDER) {
    try {
      const res = await pool.query(`SELECT * FROM "${tableName}"`);
      console.log(`Exporting ${tableName}: ${res.rows.length} rows...`);

      if (res.rows.length === 0) continue;

      sql += `-- Table: ${tableName} (${res.rows.length} rows)\n`;
      sql += `BEGIN;\n`;
      const cols = Object.keys(res.rows[0]);
      const colList = cols.map(c => `"${c}"`).join(', ');

      for (const row of res.rows) {
        if (tableName === 'users' && row.password) {
          row.password = defaultPasswordHash;
        }

        const values = cols.map(c => escapeSqlValue(row[c])).join(', ');
        sql += `INSERT INTO "${tableName}" (${colList}) VALUES (${values}) ON CONFLICT DO NOTHING;\n`;
      }

      sql += `COMMIT;\n\n`;
    } catch (err) {
      console.warn(`Could not export table ${tableName}: ${err.message}`);
    }
  }

  // 4. Update sequences
  sql += `-- 4. Reset serial sequences\n`;
  for (const tableName of TABLES_IN_ORDER) {
    if (tableName === 'user_teams' || tableName === 'criteria_weights') continue;
    sql += `SELECT setval(pg_get_serial_sequence('"${tableName}"', 'id'), COALESCE((SELECT MAX(id) FROM "${tableName}"), 1), true);\n`;
  }

  const outputPath = path.join(__dirname, '../database_seed.sql');
  fs.writeFileSync(outputPath, sql, 'utf8');
  console.log(`\n✓ Successfully regenerated database to ${outputPath} (${(fs.statSync(outputPath).size / 1024).toFixed(1)} KB)`);

  await pool.end();
}

exportDatabase().catch((err) => {
  console.error('Export failed:', err);
  process.exit(1);
});
