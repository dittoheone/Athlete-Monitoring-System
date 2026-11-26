const { pool } = require('../src/database/init');
const queries = require('../src/database/queries');

async function syncAll() {
  try {
    const athRes = await pool.query('SELECT id, name, team_id FROM athletes WHERE deleted_at IS NULL ORDER BY team_id, id');
    const athletes = athRes.rows;
    console.log(`Syncing ${athletes.length} athletes...`);

    const counts = {};
    for (const ath of athletes) {
      const st = await queries.calculateAthleteStatus(ath.id, pool);
      await pool.query("UPDATE athletes SET status = $1 WHERE id = $2", [st.status, ath.id]);
      counts[ath.team_id] = counts[ath.team_id] || {};
      counts[ath.team_id][st.status] = (counts[ath.team_id][st.status] || 0) + 1;
      console.log(`${ath.name} -> ${st.status} (${st.spkScore})`);
    }

    console.log('\nFinal Status Counts per Team:');
    console.table(counts);
    process.exit(0);
  } catch (err) {
    console.error('Error syncing:', err);
    process.exit(1);
  }
}

syncAll();
