const { pool } = require('./src/database/init');

async function migrate() {
  try {
    await pool.query(`
      ALTER TABLE match_statistics 
      ADD COLUMN IF NOT EXISTS shots_on_target INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS key_passes INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS tackles INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS interceptions INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS clearances INTEGER DEFAULT 0;
    `);
    console.log("Migration successful!");
  } catch (error) {
    console.error("Migration failed:", error);
  } finally {
    await pool.end();
  }
}

migrate();
