const { pool } = require('../src/database/init');
pool.query(`
  SELECT pg_terminate_backend(pid) 
  FROM pg_stat_activity 
  WHERE pid != pg_backend_pid() AND state = 'idle in transaction'
`).then(r => { 
  console.log('Terminated idle connections:', r.rows.length); 
  process.exit(0); 
}).catch(e => {
  console.error(e);
  process.exit(1);
});
