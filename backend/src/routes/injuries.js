const express = require("express");
const { pool } = require("../database/init");
const { authenticateToken, authorizeRole, authorizeMedicalAccess } = require("../middleware/auth");
const { logActivity } = require("../utils/activityLogger");
const { triggerNotification } = require("../utils/notificationTrigger");

const router = express.Router();
router.use(authenticateToken);

const getTeamId = (req) => req.query.teamId || (req.user.teams && req.user.teams.length > 0 ? req.user.teams[0].id : null);


// Get injuries for a team
router.get("/", async (req, res) => {
  try {
    const page = parseInt(req.query.page);
    const limit = parseInt(req.query.limit);
    const requestedTeamId = req.query.teamId ? parseInt(req.query.teamId) : null;
    const teamId = requestedTeamId || (req.user.teams && req.user.teams.length > 0 ? req.user.teams[0].id : 1);

    let query = `
      SELECT i.*, a.name as athlete_name 
      FROM injury_records i
      JOIN athletes a ON i.athlete_id = a.id
      WHERE a.team_id = $1 AND i.deleted_at IS NULL
      ORDER BY i.date DESC
    `;
    let params = [teamId];

    if (!isNaN(page) && !isNaN(limit)) {
      const offset = (page - 1) * limit;
      query += ` LIMIT $2 OFFSET $3`;
      params.push(limit, offset);
    }

    const result = await pool.query(query, params);

    let totalCount = result.rows.length;
    if (!isNaN(page) && !isNaN(limit)) {
      const countRes = await pool.query(
        `SELECT COUNT(*) FROM injury_records i JOIN athletes a ON i.athlete_id = a.id WHERE a.team_id = $1 AND i.deleted_at IS NULL`,
        [teamId]
      );
      totalCount = parseInt(countRes.rows[0].count);
    }

    res.json({
      data: result.rows,
      meta: {
        total: totalCount,
        page: isNaN(page) ? 1 : page,
        limit: isNaN(limit) ? totalCount : limit,
        totalPages: isNaN(limit) ? 1 : Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch injuries" });
  }
});

// Create injury
router.post("/", authorizeMedicalAccess(), async (req, res) => {
  try {
    const { athleteId, injuryType, severityLevel, status, estimatedRecovery, notes, date } = req.body;
    if (!athleteId || !injuryType || !severityLevel) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    // IDOR Check: Ensure athlete belongs to the user's team
    const athleteCheck = await pool.query(
      "SELECT id, name, team_id FROM athletes WHERE id = $1 AND team_id = $2",
      [athleteId, (req.query.teamId || (req.user.teams && req.user.teams.length > 0 ? req.user.teams[0].id : null))]
    );
    if (athleteCheck.rows.length === 0) {
      return res.status(403).json({ error: "Access denied. Athlete not found in your team." });
    }

    const athName = athleteCheck.rows[0].name;
    const athTeamId = athleteCheck.rows[0].team_id;

    const finalStatus = status || 'Aktif';
    const result = await pool.query(`
      INSERT INTO injury_records (athlete_id, injury_type, severity_level, status, estimated_recovery, notes, date)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id
    `, [athleteId, injuryType, severityLevel, finalStatus, estimatedRecovery, notes, date || new Date()]);

    const injuryId = result.rows[0].id;

    let athleteStatus = 'Cedera'; // default for Aktif
    if (finalStatus === 'Masa Penyembuhan') athleteStatus = 'Rehabilitasi';
    else if (finalStatus === 'Sudah Sembuh' || finalStatus === 'Dalam Pantauan') athleteStatus = 'Underperform';
    
    await pool.query("UPDATE athletes SET status = $1 WHERE id = $2", [athleteStatus, athleteId]);

    // Automatically create 5-Stage RTP Protocol for this injury
    const rtpRes = await pool.query(`
      INSERT INTO rtp_protocols (injury_id, athlete_id, current_stage, status, notes)
      VALUES ($1, $2, 1, 'In Progress', $3)
      RETURNING id
    `, [injuryId, athleteId, `Protokol RTP otomatis untuk cedera: ${injuryType}`]);
    const rtpId = rtpRes.rows[0].id;

    const stages = [
      { num: 1, name: "Istirahat Medis & Fisioterapi Awal", desc: "Pengurangan nyeri, kontrol inflamasi, dan perawatan klinis pasca-cedera." },
      { num: 2, name: "Mobilisasi & Latihan Kardio Ringan", desc: "Peregangan sendi, sepeda statis, atau latihan akuatik tanpa benturan fisik." },
      { num: 3, name: "Latihan Fisik Non-Kontak & Agility", desc: "Lari di lapangan, perubahan arah (cutting), dan drill teknik individual." },
      { num: 4, name: "Latihan Tim Penuh (Full Training)", desc: "Bergabung dalam sesi latihan taktis dan fisik bersama tim dengan pantauan intensif." },
      { num: 5, name: "Siap Bertanding (Full Return to Play)", desc: "Kondisi fisik prima 100% dan siap diturunkan dalam pertandingan resmi." }
    ];

    for (const st of stages) {
      await pool.query(`
        INSERT INTO rtp_milestones (rtp_protocol_id, stage_number, stage_name, criteria_description)
        VALUES ($1, $2, $3, $4)
      `, [rtpId, st.num, st.name, st.desc]);
    }

    // Trigger notification
    await triggerNotification({
      teamId: athTeamId,
      athleteId: athleteId,
      title: `🚨 Catatan Cedera Baru: ${athName}`,
      message: `${athName} mengalami cedera ${injuryType} (${severityLevel}). Protokol pemulihan RTP 5 Tahap telah dimulai oleh tim medis.`,
      alertType: 'RTP_UPDATE',
      priority: severityLevel === 'Berat' ? 'Critical' : 'High'
    });

    res.status(201).json({ message: "Injury recorded and RTP protocol initialized", injuryId, rtpId });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to record injury" });
  }
});

// Update injury status
router.put("/:id", authorizeMedicalAccess(), async (req, res) => {
  try {
    const { status, notes } = req.body;
    
    // IDOR Check: Ensure the injury belongs to an athlete in the user's team
    const injuryCheck = await pool.query(`
      SELECT ir.id, ir.athlete_id FROM injury_records ir
      JOIN athletes a ON ir.athlete_id = a.id
      WHERE ir.id = $1 AND a.team_id = $2
    `, [req.params.id, getTeamId(req)]);

    if (injuryCheck.rows.length === 0) {
      return res.status(403).json({ error: "Access denied. Injury not found in your team." });
    }

    await pool.query(
      "UPDATE injury_records SET status = COALESCE($1, status), notes = COALESCE($2, notes) WHERE id = $3",
      [status, notes, req.params.id]
    );

    if (status) {
      const athleteId = injuryCheck.rows[0].athlete_id;
      let athleteStatus = 'Cedera';
      if (status === 'Masa Penyembuhan') athleteStatus = 'Rehabilitasi';
      else if (status === 'Sudah Sembuh' || status === 'Dalam Pantauan') athleteStatus = 'Underperform';
      
      await pool.query("UPDATE athletes SET status = $1 WHERE id = $2", [athleteStatus, athleteId]);

      if (status === 'Sudah Sembuh') {
        await pool.query("UPDATE rtp_protocols SET status = 'Completed', current_stage = 5 WHERE injury_id = $1 AND status = 'In Progress'", [req.params.id]);
      }

      const athInfo = await pool.query("SELECT name, team_id FROM athletes WHERE id = $1", [athleteId]);
      if (athInfo.rows.length > 0) {
        await triggerNotification({
          teamId: athInfo.rows[0].team_id,
          athleteId: athleteId,
          title: `🏥 Pembaruan Status Cedera: ${athInfo.rows[0].name}`,
          message: `Status cedera ${athInfo.rows[0].name} telah diperbarui oleh tim medis menjadi: "${status}".`,
          alertType: 'RTP_UPDATE',
          priority: status === 'Sudah Sembuh' ? 'Normal' : 'High'
        });
      }
    }

    if (req.user && req.user.id && status) {
      await logActivity(req.user.id, `Memperbarui status cedera atlet (ID Cedera: ${req.params.id}) menjadi ${status}`, "Aktivitas", "Berhasil", req.ip);
    }

    res.json({ message: "Injury updated" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to update injury" });
  }
});

// Delete injury (Soft delete)
router.delete("/:id", authorizeMedicalAccess(), async (req, res) => {
  try {
    await pool.query("UPDATE injury_records SET deleted_at = NOW(), deleted_by = $1 WHERE id = $2", [req.user.id, req.params.id]);
    res.json({ message: "Injury moved to Recycle Bin" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to delete injury" });
  }
});

module.exports = router;
