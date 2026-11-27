const { pool } = require('../database/init');
const logger = require('../utils/logger');
const { triggerNotification } = require('../utils/notificationTrigger');

// Add workload entry (supports single or batch array)
exports.addWorkload = async (req, res) => {
  try {
    const records = Array.isArray(req.body) ? req.body : [req.body];
    if (records.length === 0) {
      return res.status(400).json({ error: 'Data workload kosong' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const rec of records) {
        const { athlete_id, team_id, date, duration_minutes, rpe, session_type = 'Latihan Fisik', notes = '' } = rec;
        if (!athlete_id || !duration_minutes || !rpe) continue;
        const workload = duration_minutes * rpe;
        const finalDate = date || new Date().toISOString().split('T')[0];

        await client.query(`
          INSERT INTO workload_records (athlete_id, team_id, date, duration_minutes, rpe, workload, session_type, notes)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        `, [athlete_id, team_id || null, finalDate, duration_minutes, rpe, workload, session_type, notes]);

        if (rpe >= 9 || workload > 700) {
          const athRes = await client.query('SELECT name, team_id FROM athletes WHERE id = $1', [athlete_id]);
          const athName = athRes.rows[0]?.name || `Atlet ID ${athlete_id}`;
          const targetTeamId = team_id || athRes.rows[0]?.team_id;
          await triggerNotification({
            teamId: targetTeamId,
            athleteId: athlete_id,
            title: '⚠️ Beban Latihan Ekstrem (RPE Tinggi)',
            message: `${athName} baru saja mencatat sesi dengan RPE ${rpe} (Beban: ${workload}). Pantau risiko kelelahan dan kebugarannya.`,
            alertType: 'ACWR_SPIKE',
            priority: 'High'
          });
        }
      }
      await client.query('COMMIT');
      res.status(201).json({ message: 'Berhasil mencatat workload' });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (error) {
    logger.error('Error adding workload:', error);
    res.status(500).json({ error: 'Gagal mencatat workload' });
  }
};

// Get team ACWR summary
exports.getTeamACWRSummary = async (req, res) => {
  try {
    let teamId = req.params.teamId || req.query.teamId;
    if (teamId === 'undefined' || teamId === 'null') teamId = null;
    if (!teamId && req.user?.teams?.[0]) {
      teamId = req.user.teams[0].id || req.user.teams[0];
    }
    if (!teamId) teamId = 1;

    // Fetch all athletes in team (or all active athletes if no specific team found)
    let athletesRes;
    if (teamId) {
      athletesRes = await pool.query('SELECT id, name, position, status FROM athletes WHERE team_id = $1 AND deleted_at IS NULL', [teamId]);
    }
    if (!athletesRes || athletesRes.rows.length === 0) {
      athletesRes = await pool.query('SELECT id, name, position, status FROM athletes WHERE deleted_at IS NULL');
    }
    const athletes = athletesRes.rows;

    const today = new Date();
    const date7DaysAgo = new Date(); date7DaysAgo.setDate(today.getDate() - 7);
    const date28DaysAgo = new Date(); date28DaysAgo.setDate(today.getDate() - 28);

    let str7 = date7DaysAgo.toISOString().split('T')[0];
    let str28 = date28DaysAgo.toISOString().split('T')[0];
    let strToday = today.toISOString().split('T')[0];

    // Query workloads in past 28 days for these athletes
    let workloadsRes = await pool.query(`
      SELECT id, athlete_id, date, workload, completed 
      FROM workload_records 
      WHERE date >= $1 AND date <= $2
    `, [str28, strToday]);

    // If no records found in past 28 days (e.g. database contains historical/seeded data),
    // calculate ACWR relative to the most recent workload date in DB
    if (workloadsRes.rows.length === 0) {
      const maxDateRes = await pool.query('SELECT MAX(date) as max_date FROM workload_records');
      if (maxDateRes.rows[0]?.max_date) {
        const refDate = new Date(maxDateRes.rows[0].max_date);
        const ref7DaysAgo = new Date(refDate); ref7DaysAgo.setDate(refDate.getDate() - 7);
        const ref28DaysAgo = new Date(refDate); ref28DaysAgo.setDate(refDate.getDate() - 28);
        str7 = ref7DaysAgo.toISOString().split('T')[0];
        str28 = ref28DaysAgo.toISOString().split('T')[0];
        strToday = refDate.toISOString().split('T')[0];

        workloadsRes = await pool.query(`
          SELECT id, athlete_id, date, workload, completed 
          FROM workload_records 
          WHERE date >= $1 AND date <= $2
        `, [str28, strToday]);
      }
    }

    const recordsByAthlete = {};
    workloadsRes.rows.forEach(r => {
      if (!recordsByAthlete[r.athlete_id]) recordsByAthlete[r.athlete_id] = [];
      recordsByAthlete[r.athlete_id].push(r);
    });

    const summary = athletes.map(ath => {
      const recs = recordsByAthlete[ath.id] || [];
      const hasRecords = recs.length > 0;
      const allCompleted = hasRecords && recs.every(r => r.completed);
      const someCompleted = hasRecords && recs.some(r => r.completed);

      const acuteRecs = recs.filter(r => {
        const ds = r.date instanceof Date ? r.date.toISOString().split('T')[0] : String(r.date).split('T')[0];
        return ds >= str7;
      });
      
      const acuteSum = acuteRecs.reduce((sum, r) => sum + r.workload, 0);
      const chronicSum = recs.reduce((sum, r) => sum + r.workload, 0);

      const acuteLoad = Math.round(acuteSum / 7);
      const chronicLoad = Math.round(chronicSum / 28);

      let acwr = 1.0;
      if (chronicLoad > 0) {
        acwr = parseFloat((acuteLoad / chronicLoad).toFixed(2));
      } else if (acuteLoad > 0) {
        acwr = 1.6; // high risk if starting from 0 chronic
      }

      let riskStatus = 'Zona Optimal';
      let riskColor = 'green';
      
      if (allCompleted || (someCompleted && acwr > 1.3)) {
        riskStatus = 'Sesi Selesai (Pemulihan)';
        riskColor = 'green';
        acwr = Math.min(acwr, 1.1); // Normalize ACWR load after training completion
      } else if (acwr > 1.5) {
        riskStatus = 'Risiko Tinggi Overload';
        riskColor = 'red';
      } else if (acwr >= 1.3) {
        riskStatus = 'Peringatan Beban Tinggi';
        riskColor = 'yellow';
      } else if (acwr < 0.8) {
        riskStatus = 'Kurang Latihan';
        riskColor = 'blue';
      }

      return {
        athlete_id: ath.id,
        name: ath.name,
        position: ath.position,
        status: ath.status,
        acute_load: acuteLoad,
        chronic_load: chronicLoad,
        acwr,
        risk_status: riskStatus,
        risk_color: riskColor,
        is_completed: someCompleted,
        has_records: hasRecords
      };
    });

    // Sort by highest ACWR risk
    summary.sort((a, b) => b.acwr - a.acwr);

    res.json(summary);
  } catch (error) {
    logger.error('Error getting ACWR summary:', error);
    res.status(500).json({ error: 'Gagal memuat ringkasan ACWR' });
  }
};

// Delete workload entries by athlete ID (or workload ID if provided)
exports.deleteWorkload = async (req, res) => {
  try {
    const { id } = req.params; // could be workload id or athlete id
    // Attempt to delete by primary id first
    const result = await pool.query('DELETE FROM workload_records WHERE id = $1', [id]);
    if (result.rowCount === 0) {
      // fallback: delete all records for athlete
      await pool.query('DELETE FROM workload_records WHERE athlete_id = $1', [id]);
    }
    res.json({ message: 'Beban latihan berhasil dihapus' });
  } catch (error) {
    logger.error('Error deleting workload:', error);
    res.status(500).json({ error: 'Gagal menghapus beban latihan' });
  }
};

// Mark workload as completed (sets completed flag)
exports.completeWorkload = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('UPDATE workload_records SET completed = true WHERE id = $1', [id]);
    if (result.rowCount === 0) {
      await pool.query('UPDATE workload_records SET completed = true WHERE athlete_id = $1', [id]);
    }
    res.json({ message: 'Beban latihan berhasil ditandai selesai' });
  } catch (error) {
    logger.error('Error marking workload complete:', error);
    res.status(500).json({ error: 'Gagal menandai selesai' });
  }
};
