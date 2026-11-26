const { pool } = require('../src/database/init');
pool.query("SELECT id, name, team_id, position FROM athletes WHERE status = 'Prima' AND deleted_at IS NULL ORDER BY team_id, id")
  .then(r => {
    console.table(r.rows);
    process.exit(0);
  })
  .catch(e => {
    console.error(e);
    process.exit(1);
  });
