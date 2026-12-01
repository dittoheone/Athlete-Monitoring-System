const express = require("express");
const { pool } = require("../database/init");
const { authenticateToken, authorizeRole } = require("../middleware/auth");
const { createAssessment } = require("../database/queries");

const router = express.Router();
router.use(authenticateToken);

const getTeamId = (req) => req.query.teamId || (req.user.teams && req.user.teams.length > 0 ? req.user.teams[0].id : null);


// Predefined metric structure
const METRIC_STRUCTURE = {
  "Fisik & BIA": [
    "Kecepatan (Sprint 30m) (Detik)",
    "Kekuatan (1RM Squat) (Kg)",
    "Daya Tahan (VO2 Max) (mL/kg/min)",
    "Kelincahan (Illinois) (Detik)",
    "Keseimbangan (Y-Balance) (Cm)",
    "InBody Score (0-100)",
    "Body Fat % (Opsional)"
  ],
  "Mental & Tidur": [
    "Durasi Tidur (Jam)",
    "Kualitas Tidur (1-10)",
    "Motivasi (1-10)",
    "Fokus (1-10)",
    "Kepercayaan Diri (1-10)",
    "Tingkat Stres (1-10)"
  ],
  "ERP": [
    "RPE (Intensitas Latihan) (1-10)",
    "Nyeri Otot (Soreness) (1-10)"
  ]
};

// Get all assessments for an athlete
router.get("/athlete/:athleteId", async (req, res) => {
  try {
    const athleteRes = await pool.query("SELECT team_id FROM athletes WHERE id = $1 AND deleted_at IS NULL", [req.params.athleteId]);
    if (athleteRes.rows.length === 0) {
      return res.status(404).json({ error: "Athlete not found" });
    }
    const athleteTeamId = athleteRes.rows[0].team_id;

    if (req.user.role !== 'admin' && req.user.role !== 'superadmin') {
      const isAuthorized = req.user.teams && req.user.teams.some(t => t.id === athleteTeamId);
      if (!isAuthorized) {
        return res.status(403).json({ error: "Access denied to this athlete" });
      }
    }

    const assessmentsResult = await pool.query(
      `
      SELECT a.*, u.name as assessor_name
      FROM assessments a
      LEFT JOIN users u ON a.user_id = u.id
      WHERE a.athlete_id = $1
      ORDER BY a.date DESC
    `,
      [req.params.athleteId]
    );
    const assessments = assessmentsResult.rows;

    // Get metrics for each assessment
    const assessmentsWithMetrics = [];
    for (const assessment of assessments) {
      const metricsResult = await pool.query(
        `
        SELECT metric_category, metric_name, value
        FROM assessment_metrics
        WHERE assessment_id = $1
      `,
        [assessment.id]
      );

      assessmentsWithMetrics.push({ ...assessment, metrics: metricsResult.rows });
    }

    res.json(assessmentsWithMetrics);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch assessments" });
  }
});

// Get single assessment with metrics
router.get("/:id", async (req, res) => {
  try {
    const assessmentResult = await pool.query(
      `
      SELECT a.*, u.name as assessor_name, ath.name as athlete_name, ath.team_id
      FROM assessments a
      LEFT JOIN users u ON a.user_id = u.id
      JOIN athletes ath ON a.athlete_id = ath.id
      WHERE a.id = $1
    `,
      [req.params.id]
    );

    const assessment = assessmentResult.rows[0];

    if (!assessment) {
      return res.status(404).json({ error: "Assessment not found" });
    }

    if (req.user.role !== 'admin' && req.user.role !== 'superadmin') {
      const isAuthorized = req.user.teams && req.user.teams.some(t => t.id === assessment.team_id);
      if (!isAuthorized) {
        return res.status(403).json({ error: "Access denied to this assessment" });
      }
    }

    const metricsResult = await pool.query(
      `
      SELECT metric_category, metric_name, value
      FROM assessment_metrics
      WHERE assessment_id = $1
    `,
      [req.params.id]
    );

    res.json({ ...assessment, metrics: metricsResult.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch assessment" });
  }
});

// Create assessment (Medical team only)
router.post("/", authorizeRole("medis"), async (req, res) => {
  try {
    const { athleteId, date, weight, notes, metrics } = req.body;

    if (!athleteId || !date || !metrics) {
      return res
        .status(400)
        .json({ error: "Athlete ID, date, and metrics required" });
    }

    // Input Validation per Proposal Section 2.4.1 B.b: reject non-numeric and out-of-bound percentages
    if (typeof metrics === 'object' && metrics !== null) {
      for (const [category, categoryMetrics] of Object.entries(metrics)) {
        if (typeof categoryMetrics === 'object' && categoryMetrics !== null) {
          for (const [metricName, val] of Object.entries(categoryMetrics)) {
            if (val === null || val === undefined || val === '') continue;
            const numVal = Number(val);
            if (isNaN(numVal)) {
              return res.status(400).json({ error: `Nilai untuk metrik '${metricName}' harus berupa angka numerik` });
            }
            const lowerName = metricName.toLowerCase();
            if (lowerName.includes('inbody') || lowerName.includes('fat') || lowerName.includes('%')) {
              if (numVal < 0 || numVal > 100) {
                return res.status(400).json({ error: `Nilai persentase/skor untuk '${metricName}' harus berada dalam rentang 0–100` });
              }
            }
            if (lowerName.includes('(1-10)')) {
              if (numVal < 1 || numVal > 10) {
                return res.status(400).json({ error: `Skor untuk '${metricName}' harus berada dalam rentang 1–10` });
              }
            }
          }
        }
      }
    }

    // Verify athlete exists and user has access to athlete's team
    const athleteResult = await pool.query(
      "SELECT id, team_id FROM athletes WHERE id = $1 AND deleted_at IS NULL",
      [athleteId]
    );
    const athlete = athleteResult.rows[0];

    if (!athlete) {
      return res.status(404).json({ error: "Athlete not found" });
    }

    if (req.user.role !== 'admin' && req.user.role !== 'superadmin') {
      const isAuthorized = req.user.teams && req.user.teams.some(t => t.id === athlete.team_id);
      if (!isAuthorized) {
        return res.status(403).json({ error: "Access denied to this athlete" });
      }
    }

    // Check if assessment already exists for this athlete on this date
    const existingAssessmentResult = await pool.query(
      "SELECT id FROM assessments WHERE athlete_id = $1 AND date = $2",
      [athleteId, date]
    );

    const existingId = existingAssessmentResult.rows[0]?.id;

    if (existingId) {
      // Append metrics to existing assessment
      for (const [category, categoryMetrics] of Object.entries(metrics)) {
        for (const [metricName, value] of Object.entries(categoryMetrics)) {
          // Upsert metric manually
          await pool.query(
            "DELETE FROM assessment_metrics WHERE assessment_id = $1 AND metric_category = $2 AND metric_name = $3",
            [existingId, category, metricName]
          );
          await pool.query(
            `
            INSERT INTO assessment_metrics (assessment_id, metric_category, metric_name, value)
            VALUES ($1, $2, $3, $4)
            `,
            [existingId, category, metricName, value]
          );
        }
      }
      
      // Trigger recalculation of status
      const { calculateAthleteStatus } = require("../database/queries");
      const client = await pool.connect();
      try {
        const { status } = await calculateAthleteStatus(athleteId, client);
        await client.query(
          "UPDATE athletes SET status = $1, last_assessment_date = (SELECT MAX(date) FROM assessments WHERE athlete_id = $2) WHERE id = $2",
          [status, athleteId]
        );
      } finally {
        client.release();
      }

      return res.status(200).json({
        message: "Assessment updated successfully",
        assessmentId: existingId,
      });
    }

    const assessmentId = await createAssessment(
      athleteId,
      req.user.id,
      date,
      weight,
      notes,
      metrics
    );

    res.status(201).json({
      message: "Assessment created successfully",
      assessmentId,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to create assessment" });
  }
});

// Bulk import assessments (Medical / Coach / Admin)
router.post("/bulk-import", authorizeRole("medis", "coach", "admin", "pelatih"), async (req, res) => {
  const client = await pool.connect();
  try {
    const { assessments } = req.body;
    if (!Array.isArray(assessments) || assessments.length === 0) {
      return res.status(400).json({ error: "Data impor kosong atau format tidak valid" });
    }

    const { calculateAthleteStatus } = require("../database/queries");
    let successCount = 0;
    let updatedCount = 0;
    let failedCount = 0;
    const errors = [];

    await client.query("BEGIN");

    for (let i = 0; i < assessments.length; i++) {
      const item = assessments[i];
      const { athleteId, date, weight, notes = "Impor Massal Excel/CSV", metrics } = item;

      if (!athleteId || !date || !metrics) {
        failedCount++;
        errors.push({ row: i + 1, error: "Missing athleteId, date, or metrics" });
        continue;
      }

      // Check if athlete exists in team
      const athRes = await client.query("SELECT id FROM athletes WHERE id = $1 AND deleted_at IS NULL", [athleteId]);
      if (athRes.rows.length === 0) {
        failedCount++;
        errors.push({ row: i + 1, error: `Atlet ID ${athleteId} tidak ditemukan` });
        continue;
      }

      // Check existing assessment
      const existRes = await client.query("SELECT id FROM assessments WHERE athlete_id = $1 AND date = $2", [athleteId, date]);
      const existingId = existRes.rows[0]?.id;

      if (existingId) {
        for (const [category, categoryMetrics] of Object.entries(metrics)) {
          for (const [metricName, value] of Object.entries(categoryMetrics)) {
            await client.query(
              "DELETE FROM assessment_metrics WHERE assessment_id = $1 AND metric_category = $2 AND metric_name = $3",
              [existingId, category, metricName]
            );
            await client.query(
              "INSERT INTO assessment_metrics (assessment_id, metric_category, metric_name, value) VALUES ($1, $2, $3, $4)",
              [existingId, category, metricName, value]
            );
          }
        }
        updatedCount++;
      } else {
        // Create new assessment
        const insertAssRes = await client.query(
          "INSERT INTO assessments (athlete_id, user_id, date, weight_kg, notes) VALUES ($1, $2, $3, $4, $5) RETURNING id",
          [athleteId, req.user.id, date, weight || null, notes]
        );
        const newId = insertAssRes.rows[0].id;

        for (const [category, categoryMetrics] of Object.entries(metrics)) {
          for (const [metricName, value] of Object.entries(categoryMetrics)) {
            await client.query(
              "INSERT INTO assessment_metrics (assessment_id, metric_category, metric_name, value) VALUES ($1, $2, $3, $4)",
              [newId, category, metricName, value]
            );
          }
        }
        successCount++;
      }

      // Recalculate status
      const { status } = await calculateAthleteStatus(athleteId, client);
      await client.query(
        "UPDATE athletes SET status = $1, last_assessment_date = (SELECT MAX(date) FROM assessments WHERE athlete_id = $2) WHERE id = $2",
        [status, athleteId]
      );
    }

    await client.query("COMMIT");

    res.json({
      message: "Proses impor massal selesai",
      summary: {
        total: assessments.length,
        successCount,
        updatedCount,
        failedCount,
        errors
      }
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Bulk import error:", error);
    res.status(500).json({ error: "Gagal memproses impor massal" });
  } finally {
    client.release();
  }
});

// Get metric structure
router.get("/metrics/structure", (req, res) => {
  res.json(METRIC_STRUCTURE);
});

module.exports = router;
