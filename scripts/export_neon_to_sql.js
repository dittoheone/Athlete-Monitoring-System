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
  sql += `BEGIN;\n\n`;

  // Disable triggers / truncate
  sql += `-- 1. Clean existing sample data\n`;
  const truncateTables = TABLES_IN_ORDER.slice().reverse().map(t => `"${t}"`).join(', ');
  sql += `TRUNCATE TABLE ${truncateTables} RESTART IDENTITY CASCADE;\n\n`;

  for (const tableName of TABLES_IN_ORDER) {
    try {
      const res = await pool.query(`SELECT * FROM "${tableName}"`);
      console.log(`Exporting ${tableName}: ${res.rows.length} rows...`);

      if (res.rows.length === 0) continue;

      sql += `-- Table: ${tableName} (${res.rows.length} rows)\n`;
      const cols = Object.keys(res.rows[0]);
      const colList = cols.map(c => `"${c}"`).join(', ');

      for (const row of res.rows) {
        // If users table and password column, override with default hashed password
        if (tableName === 'users' && row.password) {
          row.password = defaultPasswordHash;
        }

        const values = cols.map(c => escapeSqlValue(row[c])).join(', ');
        sql += `INSERT INTO "${tableName}" (${colList}) VALUES (${values}) ON CONFLICT DO NOTHING;\n`;
      }

      sql += `\n`;
    } catch (err) {
      console.warn(`Could not export table ${tableName}: ${err.message}`);
    }
  }

  // Update sequences
  sql += `-- Reset serial sequences\n`;
  for (const tableName of TABLES_IN_ORDER) {
    if (tableName === 'user_teams' || tableName === 'criteria_weights') continue;
    sql += `SELECT setval(pg_get_serial_sequence('"${tableName}"', 'id'), COALESCE((SELECT MAX(id) FROM "${tableName}"), 1), true);\n`;
  }

  sql += `\nCOMMIT;\n`;

  const outputPath = path.join(__dirname, '../database_seed.sql');
  fs.writeFileSync(outputPath, sql, 'utf8');
  console.log(`\n✓ Successfully exported database to ${outputPath} (${(fs.statSync(outputPath).size / 1024).toFixed(1)} KB)`);

  await pool.end();
}

exportDatabase().catch((err) => {
  console.error('Export failed:', err);
  process.exit(1);
});
