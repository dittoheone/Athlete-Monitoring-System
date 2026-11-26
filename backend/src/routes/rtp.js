const express = require("express");
const { pool } = require("../database/init");
const { authenticateToken, authorizeRole, authorizeMedicalAccess } = require("../middleware/auth");
const logger = require("../utils/logger");
const { triggerNotification } = require("../utils/notificationTrigger");

const router = express.Router();
router.use(authenticateToken);

// Get active or all RTP protocols for an athlete
router.get("/athlete/:athleteId", async (req, res) => {
  try {
    const { athleteId } = req.params;
    const result = await pool.query(
      `SELECT p.*, ir.injury_type, ir.severity_level, ir.date as injury_date
       FROM rtp_protocols p
       JOIN injury_records ir ON p.injury_id = ir.id
       WHERE p.athlete_id = $1
       ORDER BY p.created_at DESC`,
      [athleteId]
    );

    const protocols = result.rows;
    for (let p of protocols) {
      const msRes = await pool.query(
        `SELECT m.*, u.name as signed_by_name
         FROM rtp_milestones m
         LEFT JOIN users u ON m.medical_signoff_by = u.id
         WHERE m.rtp_protocol_id = $1
         ORDER BY m.stage_number ASC`,
        [p.id]
      );
      p.milestones = msRes.rows;
    }

    res.json(protocols);
  } catch (error) {
    logger.error("Error fetching athlete RTP protocols:", error);
    res.status(500).json({ error: "Gagal memuat protokol RTP" });
  }
});

// Get RTP protocol for a specific injury
router.get("/injury/:injuryId", async (req, res) => {
  try {
    const { injuryId } = req.params;
    const result = await pool.query(
      `SELECT p.*, ir.injury_type, ir.severity_level, ir.date as injury_date, a.name as athlete_name, a.team_id
       FROM rtp_protocols p
       JOIN injury_records ir ON p.injury_id = ir.id
       JOIN athletes a ON p.athlete_id = a.id
       WHERE p.injury_id = $1
       ORDER BY p.created_at DESC LIMIT 1`,
      [injuryId]
    );

    let protocol = result.rows[0];

    if (!protocol) {
      // Lazy auto-initialization for pre-existing injury records
      const injCheck = await pool.query(
        `SELECT ir.*, a.name as athlete_name, a.team_id
         FROM injury_records ir
         JOIN athletes a ON ir.athlete_id = a.id
         WHERE ir.id = $1`,
        [injuryId]
      );

      if (injCheck.rows.length === 0) {
        return res.status(404).json({ error: "Catatan cedera tidak ditemukan" });
      }

      const inj = injCheck.rows[0];
      const rtpCreate = await pool.query(
        `INSERT INTO rtp_protocols (injury_id, athlete_id, current_stage, status, notes)
         VALUES ($1, $2, 1, 'In Progress', $3)
         RETURNING *`,
        [inj.id, inj.athlete_id, `Protokol RTP diinisialisasi otomatis untuk: ${inj.injury_type}`]
      );

      protocol = rtpCreate.rows[0];
      protocol.injury_type = inj.injury_type;
      protocol.severity_level = inj.severity_level;
      protocol.injury_date = inj.date;
      protocol.athlete_name = inj.athlete_name;
      protocol.team_id = inj.team_id;

      const defaultStages = [
        { num: 1, name: "Istirahat Medis & Fisioterapi Awal", desc: "Pengurangan nyeri, kontrol inflamasi, dan perawatan klinis pasca-cedera." },
        { num: 2, name: "Mobilisasi & Latihan Kardio Ringan", desc: "Peregangan sendi, sepeda statis, atau latihan akuatik tanpa benturan fisik." },
        { num: 3, name: "Latihan Fisik Non-Kontak & Agility", desc: "Lari di lapangan, perubahan arah (cutting), dan drill teknik individual." },
        { num: 4, name: "Latihan Tim Penuh (Full Training)", desc: "Bergabung dalam sesi latihan taktis dan fisik bersama tim dengan pantauan intensif." },
        { num: 5, name: "Siap Bertanding (Full Return to Play)", desc: "Kondisi fisik prima 100% dan siap diturunkan dalam pertandingan resmi." }
      ];

      for (const st of defaultStages) {
        await pool.query(
          `INSERT INTO rtp_milestones (rtp_protocol_id, stage_number, stage_name, criteria_description)
           VALUES ($1, $2, $3, $4)`,
          [protocol.id, st.num, st.name, st.desc]
        );
      }
    }
    const msRes = await pool.query(
      `SELECT m.*, u.name as signed_by_name
       FROM rtp_milestones m
       LEFT JOIN users u ON m.medical_signoff_by = u.id
       WHERE m.rtp_protocol_id = $1
       ORDER BY m.stage_number ASC`,
      [protocol.id]
    );
    protocol.milestones = msRes.rows;

    res.json(protocol);
  } catch (error) {
    logger.error("Error fetching injury RTP protocol:", error);
    res.status(500).json({ error: "Gagal memuat protokol RTP" });
  }
});

// Medical sign-off for a milestone (Strictly Medical side!)
router.put("/milestone/:id/signoff", authorizeMedicalAccess(), async (req, res) => {
  try {
    const milestoneId = parseInt(req.params.id);
    const { notes } = req.body;
    const userId = req.user.id;

    // Get milestone info
    const msCheck = await pool.query(
      `SELECT m.*, p.id as protocol_id, p.athlete_id, p.injury_id, p.current_stage, a.name as athlete_name, a.team_id
       FROM rtp_milestones m
       JOIN rtp_protocols p ON m.rtp_protocol_id = p.id
       JOIN athletes a ON p.athlete_id = a.id
       WHERE m.id = $1`,
      [milestoneId]
    );

    if (msCheck.rows.length === 0) {
      return res.status(404).json({ error: "Milestone tidak ditemukan" });
    }

    const ms = msCheck.rows[0];

    // Update milestone
    const updateRes = await pool.query(
      `UPDATE rtp_milestones
       SET medical_signoff = TRUE, medical_signoff_by = $1, medical_signoff_at = NOW(), completed_at = NOW(), notes = COALESCE($2, notes)
       WHERE id = $3
       RETURNING *`,
      [userId, notes || null, milestoneId]
    );

    // If this stage was the current stage, advance protocol current_stage
    let newStage = ms.current_stage;
    let newStatus = 'In Progress';
    if (ms.stage_number >= ms.current_stage) {
      if (ms.stage_number === 5) {
        newStage = 5;
        newStatus = 'Completed';
        // Auto-clear injury and athlete status
        await pool.query("UPDATE injury_records SET status = 'Sudah Sembuh' WHERE id = $1", [ms.injury_id]);
        await pool.query("UPDATE athletes SET status = 'Prima' WHERE id = $1", [ms.athlete_id]);
      } else {
        newStage = ms.stage_number + 1;
        // If entering stage 4 (Full training), set athlete status to Fit/Rehabilitasi
        if (newStage === 4) {
          await pool.query("UPDATE athletes SET status = 'Fit' WHERE id = $1", [ms.athlete_id]);
        }
      }
      await pool.query("UPDATE rtp_protocols SET current_stage = $1, status = $2 WHERE id = $3", [newStage, newStatus, ms.protocol_id]);
    }

    // Trigger notification
    await triggerNotification({
      teamId: ms.team_id,
      athleteId: ms.athlete_id,
      title: `✅ Kelulusan Tahap Rehabilitasi (RTP Tahap ${ms.stage_number})`,
      message: `Tim Medis telah menyetujui kelulusan ${ms.athlete_name} untuk Tahap ${ms.stage_number} (${ms.stage_name}). Status sekarang: ${newStatus === 'Completed' ? 'Siap Bertanding' : `Lanjut ke Tahap ${newStage}`}.`,
      alertType: 'RTP_UPDATE',
      priority: newStatus === 'Completed' ? 'High' : 'Normal'
    });

    res.json({
      success: true,
      milestone: updateRes.rows[0],
      newStage,
      newStatus
    });
  } catch (error) {
    logger.error("Error signing off RTP milestone:", error);
    res.status(500).json({ error: "Gagal memberikan persetujuan medis pada milestone" });
  }
});

module.exports = router;
