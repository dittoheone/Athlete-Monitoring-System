const { pool } = require('../src/database/init');
const queries = require('../src/database/queries');

async function adjustStatuses() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('1. Got connection and began transaction');

    const athRes = await client.query('SELECT id, name, team_id, position FROM athletes WHERE deleted_at IS NULL ORDER BY team_id, id');
    const athletes = athRes.rows;
    console.log(`2. Fetched ${athletes.length} athletes`);

    const targetMap = {
      28: 'Rehabilitasi',
      27: 'Underperform',
      29: 'Underperform',
      31: 'Underperform',
      39: 'Underperform',
      45: 'Underperform',
      3: 'Fit',
      4: 'Fit',
      30: 'Fit',
      32: 'Fit',
      33: 'Fit',
      34: 'Fit',
      35: 'Fit',
      36: 'Fit',
      37: 'Fit',
      40: 'Fit',
      41: 'Fit',
      42: 'Fit',
      44: 'Fit',
      103: 'Underperform',
      105: 'Underperform',
      98: 'Fit',
      100: 'Fit',
      102: 'Fit',
      104: 'Fit',
      106: 'Fit'
    };

    console.log('3. Checking injury record for athlete 28');
    const checkInj28 = await client.query("SELECT id FROM injury_records WHERE athlete_id = 28 AND deleted_at IS NULL AND status = 'Rehabilitasi'");
    if (checkInj28.rows.length === 0) {
      await client.query(`
        INSERT INTO injury_records (athlete_id, injury_type, severity_level, status, estimated_recovery, notes, date)
        VALUES (28, 'Hamstring Strain', 'Ringan', 'Rehabilitasi', '2 minggu', 'Pemulihan bertahap pasca cedera ringan', CURRENT_DATE)
      `);
      console.log('Inserted rehab record for athlete 28');
    }

    console.log('4. Modifying assessment metrics...');
    for (const ath of athletes) {
      const target = targetMap[ath.id];
      if (target === 'Underperform' || target === 'Fit') {
        const latestAss = await client.query("SELECT id FROM assessments WHERE athlete_id = $1 ORDER BY date DESC LIMIT 1", [ath.id]);
        if (latestAss.rows.length > 0) {
          const assId = latestAss.rows[0].id;
          
          const stdRes = await client.query("SELECT metric_name, standard_value FROM team_standards WHERE team_id = $1 AND position = $2", [ath.team_id, ath.position]);
          const standards = {};
          stdRes.rows.forEach(r => standards[r.metric_name] = r.standard_value);

          const metricsRes = await client.query("SELECT id, metric_name, value FROM assessment_metrics WHERE assessment_id = $1", [assId]);
          
          for (const m of metricsRes.rows) {
            const name = m.metric_name;
            const lower = name.toLowerCase();
            
            let ideal = 100;
            for (const [k, v] of Object.entries(standards)) {
              if (lower.includes('sprint') && k.toLowerCase().includes('sprint')) ideal = parseFloat(v);
              else if (lower.includes('squat') && k.toLowerCase().includes('squat')) ideal = parseFloat(v);
              else if (lower.includes('vo') && k.toLowerCase().includes('vo')) ideal = parseFloat(v);
              else if (lower.includes('illinois') && k.toLowerCase().includes('illinois')) ideal = parseFloat(v);
              else if (lower.includes('balance') && k.toLowerCase().includes('balance')) ideal = parseFloat(v);
              else if (lower.includes('inbody') && k.toLowerCase().includes('inbody')) ideal = parseFloat(v);
            }

            let newVal = parseFloat(m.value) || ideal;

            const is1to10 = lower.includes('(1-10)') || lower.includes('kualitas tidur') || lower.includes('motivasi') || lower.includes('fokus') || lower.includes('kepercayaan diri');

            if (target === 'Underperform') {
              if (lower.includes('sprint') || lower.includes('illinois')) {
                newVal = (ideal * 1.5).toFixed(2);
              } else if (lower.includes('inbody')) {
                newVal = 55;
              } else if (lower.includes('stres')) {
                newVal = 8;
              } else if (lower.includes('durasi tidur')) {
                newVal = 4.5;
              } else if (is1to10) {
                newVal = 4.5;
              } else {
                newVal = (ideal * 0.50).toFixed(1);
              }
            } else if (target === 'Fit') {
              if (lower.includes('sprint') || lower.includes('illinois')) {
                newVal = (ideal * 1.15).toFixed(2);
              } else if (lower.includes('inbody')) {
                newVal = 76;
              } else if (lower.includes('stres')) {
                newVal = 5;
              } else if (lower.includes('durasi tidur')) {
                newVal = 6.5;
              } else if (is1to10) {
                newVal = 7.5;
              } else {
                newVal = (ideal * 0.78).toFixed(1);
              }
            }
            await client.query("UPDATE assessment_metrics SET value = $1 WHERE id = $2", [newVal, m.id]);
          }
          console.log(`Updated ${ath.name} -> ${target}`);
        }
      }
    }

    await client.query('COMMIT');
    console.log('5. Metrics modified successfully and committed.');

    console.log('6. Recalculating and syncing status for all athletes using client...');
    const counts = {};
    for (const ath of athletes) {
      const st = await queries.calculateAthleteStatus(ath.id, client);
      await client.query("UPDATE athletes SET status = $1 WHERE id = $2", [st.status, ath.id]);
      counts[ath.team_id] = counts[ath.team_id] || {};
      counts[ath.team_id][st.status] = (counts[ath.team_id][st.status] || 0) + 1;
    }

    console.log('\nFinal Status Counts per Team:');
    console.table(counts);

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error modifying statuses:', err);
  } finally {
    client.release();
    pool.end();
  }
}

adjustStatuses();
