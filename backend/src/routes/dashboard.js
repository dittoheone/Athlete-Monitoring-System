const express = require("express");
const { pool } = require("../database/init");
const { authenticateToken } = require("../middleware/auth");

const router = express.Router();
router.use(authenticateToken);

const getTeamId = (req) => {
  const raw = req.query.teamId;
  if (raw !== undefined && raw !== null && raw !== "" && raw !== "undefined" && raw !== "null") {
    const parsed = parseInt(raw, 10);
    if (!isNaN(parsed)) return parsed;
  }
  return req.user.teams && req.user.teams.length > 0 ? req.user.teams[0].id : 1;
};
const normalizeMetricName = (str) => (str || '').replace(/₂/g, '2').toLowerCase().replace(/\s+/g, ' ').trim();
const isMentalOrSleepMetric = (metricName = '') => {
  const n = metricName.toLowerCase();
  return n.includes('tidur') || n.includes('sleep') || n.includes('motivasi') || n.includes('fokus') || n.includes('percaya') || n.includes('stres') || n.includes('stress');
};

async function checkAthleteAccess(req, athleteId) {
  const athleteResult = await pool.query(
    "SELECT id, position, team_id FROM athletes WHERE id = $1 AND deleted_at IS NULL",
    [athleteId]
  );
  const athlete = athleteResult.rows[0];
  if (!athlete) {
    return { status: 404, error: "Athlete not found" };
  }
  if (req.user.role !== 'admin' && req.user.role !== 'superadmin') {
    const isAuthorized = req.user.teams && req.user.teams.some(t => t.id === athlete.team_id);
    if (!isAuthorized) {
      return { status: 403, error: "Access denied to this athlete" };
    }
  }
  return { athlete };
}

// Get athlete performance tracking data
router.get("/athlete/:athleteId/performance", async (req, res) => {
  try {
    const { athleteId } = req.params;
    const { category, metric } = req.query;

    const access = await checkAthleteAccess(req, athleteId);
    if (access.error) return res.status(access.status).json({ error: access.error });
    const athlete = access.athlete;

    let query = `
      SELECT 
        a.date,
        am.metric_category,
        am.metric_name,
        am.value
      FROM assessments a
      JOIN assessment_metrics am ON a.id = am.assessment_id
      WHERE a.athlete_id = $1
    `;
    const params = [athleteId];
    let paramCount = 2;

    if (category) {
      query += ` AND am.metric_category = $${paramCount++}`;
      params.push(category);
    }

    if (metric) {
      query += ` AND REPLACE(am.metric_name, '₂', '2') = REPLACE($${paramCount++}, '₂', '2')`;
      params.push(metric);
    }

    query += " ORDER BY a.date ASC, a.id ASC";

    const dataResult = await pool.query(query, params);
    const data = dataResult.rows;

    // Fetch standard benchmarks for normalizations (fallback to default team if needed)
    const stdRes = await pool.query(
      `SELECT metric_name, standard_value 
       FROM team_standards 
       WHERE (team_id = $1 OR team_id = 1 OR team_id IS NULL) AND position = $2`,
      [athlete.team_id || 1, athlete.position]
    );
    const standards = {};
    stdRes.rows.forEach(r => {
      standards[r.metric_name] = r.standard_value;
      standards[normalizeMetricName(r.metric_name)] = r.standard_value;
    });

    // Calculate percentage changes (merging VO₂ / VO2 variants under canonical metric key)
    const processedData = [];
    const groupedByMetric = {};

    data.forEach((row) => {
      const mNorm = normalizeMetricName(row.metric_name);
      const key = `${row.metric_category}-${mNorm}`;
      if (!groupedByMetric[key]) {
        groupedByMetric[key] = [];
      }
      const dateStr = row.date instanceof Date ? row.date.toISOString().split('T')[0] : String(row.date).split('T')[0];
      const existingIdx = groupedByMetric[key].findIndex((r) => {
        const rDate = r.date instanceof Date ? r.date.toISOString().split('T')[0] : String(r.date).split('T')[0];
        return rDate === dateStr;
      });
      if (existingIdx >= 0) {
        groupedByMetric[key][existingIdx] = row;
      } else {
        groupedByMetric[key].push(row);
      }
    });

    Object.entries(groupedByMetric).forEach(([key, values]) => {
        const displayMetricName = (values[0].metric_name || '').replace(/₂/g, '2');
        const points = values.map((v, idx) => {
          let percentageChange = 0;
          if (idx > 0) {
            const prev = parseFloat(values[idx - 1].value) || 0;
            const current = parseFloat(v.value) || 0;
            percentageChange = prev > 0 ? ((current - prev) / prev) * 100 : 0;
          }

          let score = 0;
          const val = parseFloat(v.value) || 0;
          const cat = v.metric_category.toLowerCase();
          const name = v.metric_name.toLowerCase();
          const mNorm = normalizeMetricName(v.metric_name);

          if (cat.includes('fisik') || cat.includes('physical')) {
            const ideal = parseFloat(standards[v.metric_name] !== undefined ? standards[v.metric_name] : standards[mNorm]) || val || 1;
            if (name.includes('sprint') || name.includes('illinois')) {
              score = Math.min(100, (ideal / (val || 1)) * 100);
            } else {
              score = Math.min(100, (val / ideal) * 100);
            }
          } else {
             // Normalize Mental/Sleep to 0-100 too for unified charts
             score = val > 10 ? 100 : val * 10;
          }

          return {
            date: v.date,
            category: v.metric_category,
            metric: displayMetricName,
            value: v.value,
            normalizedScore: Math.round(score),
            percentageChange: Math.round(percentageChange * 10) / 10,
          };
        });

      processedData.push({
        category: values[0].metric_category,
        metric: displayMetricName,
        data: points,
      });
    });

    res.json(processedData);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch performance data" });
  }
});

// Get latest physical assessment for spider chart
router.get("/athlete/:athleteId/physical", async (req, res) => {
  try {
    const { athleteId } = req.params;
    const access = await checkAthleteAccess(req, athleteId);
    if (access.error) return res.status(access.status).json({ error: access.error });

    const latestAssessmentResult = await pool.query(
      `
      SELECT a.id, a.date, ath.position, ath.team_id
      FROM assessments a
      JOIN athletes ath ON a.athlete_id = ath.id
      WHERE a.athlete_id = $1
      ORDER BY a.date DESC, a.id DESC
      LIMIT 1
    `,
      [athleteId]
    );

    const latestAssessment = latestAssessmentResult.rows[0];

    if (!latestAssessment) {
      return res.json({ metrics: [], overallScore: 0 });
    }

    const metricsResult = await pool.query(
      `
      SELECT metric_name, value
      FROM assessment_metrics
      WHERE assessment_id = $1 AND metric_category = 'Fisik & BIA'
      ORDER BY id ASC
    `,
      [latestAssessment.id]
    );
    const metrics = metricsResult.rows.filter(m => !isMentalOrSleepMetric(m.metric_name));

    // Fetch standards for the athlete's team & position (fallback to default team if needed)
    const stdRes = await pool.query(
      `SELECT metric_name, standard_value 
       FROM team_standards 
       WHERE (team_id = $1 OR team_id = 1 OR team_id IS NULL) AND position = $2`, 
      [latestAssessment.team_id || 1, latestAssessment.position]
    );
    const standards = {};
    stdRes.rows.forEach(r => {
      standards[r.metric_name] = r.standard_value;
      standards[normalizeMetricName(r.metric_name)] = r.standard_value;
    });

    // Calculate overall fitness score (normalized 0-100 based on standard values)
    let totalScore = 0;
    let scoreCount = 0;
    
    const processedMetrics = metrics.map(m => {
      let score = 0;
      const val = parseFloat(m.value) || 0;
      const mNorm = normalizeMetricName(m.metric_name);
      const ideal = parseFloat(standards[m.metric_name] !== undefined ? standards[m.metric_name] : standards[mNorm]) || val || 1;
      const name = m.metric_name.toLowerCase();

      if (name.includes('sprint') || name.includes('illinois')) {
        score = Math.min(100, (ideal / (val || 1)) * 100);
      } else {
        score = Math.min(100, (val / ideal) * 100);
      }
      
      totalScore += score;
      scoreCount++;

      return {
        metric: (m.metric_name || '').replace(/₂/g, '2'),
        value: val,
        rawValue: val,
        standardValue: ideal !== 1 ? ideal : '-',
        normalizedScore: Math.round(score),
        maxValue: 100,
      };
    });

    const overallScore = scoreCount > 0 ? Math.round(totalScore / scoreCount) : 0;

    res.json({
      date: latestAssessment.date,
      metrics: processedMetrics,
      overallScore,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch physical data" });
  }
});

// Get mental health data
router.get("/athlete/:athleteId/mental", async (req, res) => {
  try {
    const { athleteId } = req.params;
    const access = await checkAthleteAccess(req, athleteId);
    if (access.error) return res.status(access.status).json({ error: access.error });

    const latestAssessmentResult = await pool.query(
      `
      SELECT a.id, a.date
      FROM assessments a
      WHERE a.athlete_id = $1
      ORDER BY a.date DESC, a.id DESC
      LIMIT 1
    `,
      [athleteId]
    );

    const latestAssessment = latestAssessmentResult.rows[0];

    if (!latestAssessment) {
      return res.json({ metrics: [] });
    }

    const metricsResult = await pool.query(
      `
      SELECT metric_category, metric_name, value
      FROM assessment_metrics
      WHERE assessment_id = $1
      ORDER BY id ASC
    `,
      [latestAssessment.id]
    );
    // Filter only mental metrics (including Kepercayaan Diri even if previously saved under Fisik & BIA)
    const metrics = metricsResult.rows.filter(m => {
      const lower = m.metric_name.toLowerCase();
      const isSleep = lower.includes('tidur') || lower.includes('sleep');
      const isMental = m.metric_category === 'Mental & Tidur' || lower.includes('percaya') || lower.includes('motivasi') || lower.includes('fokus') || lower.includes('stres') || lower.includes('stress');
      return isMental && !isSleep;
    });

    res.json({
      date: latestAssessment.date,
      metrics: metrics.map((m) => ({
        metric: m.metric_name,
        value: m.value,
        maxValue: 10,
      })),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch mental health data" });
  }
});

// Get sleep quality data
router.get("/athlete/:athleteId/sleep", async (req, res) => {
  try {
    const { athleteId } = req.params;
    const access = await checkAthleteAccess(req, athleteId);
    if (access.error) return res.status(access.status).json({ error: access.error });

    const latestAssessmentResult = await pool.query(
      `
      SELECT a.id, a.date
      FROM assessments a
      WHERE a.athlete_id = $1
      ORDER BY a.date DESC, a.id DESC
      LIMIT 1
    `,
      [athleteId]
    );
    
    const latestAssessment = latestAssessmentResult.rows[0];

    if (!latestAssessment) {
      return res.json({ metrics: [], warning: null });
    }

    const metricsResult = await pool.query(
      `
      SELECT metric_name, value
      FROM assessment_metrics
      WHERE assessment_id = $1 AND metric_category = 'Mental & Tidur'
      ORDER BY id ASC
    `,
      [latestAssessment.id]
    );
    // Filter only sleep metrics
    const metrics = metricsResult.rows.filter(m => 
      m.metric_name.toLowerCase().includes('tidur') || 
      m.metric_name.toLowerCase().includes('sleep')
    );

    // Check for sleep warning (support both "Durasi Tidur (Jam)" and legacy "Rata-rata Jam Tidur")
    const isSleepDurationMetric = (name = '') => {
      const n = name.toLowerCase();
      return n.includes('durasi') || n === 'rata-rata jam tidur';
    };
    const avgSleep = metrics.find((m) => isSleepDurationMetric(m.metric_name));
    const warning =
      avgSleep && avgSleep.value < 7
        ? "Atlet kurang tidur! Disarankan minimal 7-9 jam per malam."
        : null;

    res.json({
      date: latestAssessment.date,
      metrics: metrics.map((m) => ({
        metric: m.metric_name,
        value: m.value,
        maxValue: isSleepDurationMetric(m.metric_name) ? 12 : 10,
      })),
      warning,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch sleep data" });
  }
});

// Get ERP data
router.get("/athlete/:athleteId/erp", async (req, res) => {
  try {
    const { athleteId } = req.params;
    const access = await checkAthleteAccess(req, athleteId);
    if (access.error) return res.status(access.status).json({ error: access.error });

    const latestAssessmentResult = await pool.query(
      `
      SELECT a.id, a.date
      FROM assessments a
      WHERE a.athlete_id = $1
      ORDER BY a.date DESC, a.id DESC
      LIMIT 1
    `,
      [athleteId]
    );

    const latestAssessment = latestAssessmentResult.rows[0];

    if (!latestAssessment) {
      return res.json({ metrics: [] });
    }

    const metricsResult = await pool.query(
      `
      SELECT metric_name, value
      FROM assessment_metrics
      WHERE assessment_id = $1 AND metric_category = 'ERP'
      ORDER BY id ASC
    `,
      [latestAssessment.id]
    );

    res.json({
      date: latestAssessment.date,
      metrics: metricsResult.rows.map((m) => ({
        metric: m.metric_name,
        value: m.value,
        maxValue: 10,
      })),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch ERP data" });
  }
});

// Get team overview
router.get("/team/overview", async (req, res) => {
  try {
    const { getTeamOverview } = require("../database/queries");
    const teamId = getTeamId(req);
    const athletes = await getTeamOverview(teamId);

    // Get status distribution
    const statusCounts = {
      Prima: 0,
      Fit: 0,
      Underperform: 0,
      Cedera: 0,
      Rehabilitasi: 0,
    };

    athletes.forEach((a) => {
      if (statusCounts[a.status] !== undefined) {
        statusCounts[a.status]++;
      } else {
        statusCounts[a.status] = 1;
      }
    });

    // Get position distribution
    const positionCounts = {
      Striker: 0,
      Midfielder: 0,
      Defender: 0,
      Goalkeeper: 0,
    };

    athletes.forEach((a) => {
      positionCounts[a.position] = (positionCounts[a.position] || 0) + 1;
    });

    const athletesWithFisik = athletes.filter((a) => (a.fisikScore || 0) > 0);
    const athletesWithMental = athletes.filter((a) => (a.mentalScore || 0) > 0);
    const athletesWithTidur = athletes.filter((a) => (a.tidurDurasi || 0) > 0);

    const avgTeamFitness = athletesWithFisik.length > 0
      ? Math.round(athletesWithFisik.reduce((sum, a) => sum + a.fisikScore, 0) / athletesWithFisik.length)
      : 0;

    // Calculate team averages for mental and tidur
    const avgTeamMental = athletesWithMental.length > 0
      ? Math.round(athletesWithMental.reduce((sum, a) => sum + a.mentalScore, 0) / athletesWithMental.length)
      : 0;
    const avgTeamTidur = athletesWithTidur.length > 0
      ? (athletesWithTidur.reduce((sum, a) => sum + a.tidurDurasi, 0) / athletesWithTidur.length).toFixed(1)
      : 0;

    res.json({
      totalAthletes: athletes.length,
      statusDistribution: statusCounts,
      positionDistribution: positionCounts,
      avgTeamFitness,
      avgTeamMental,
      avgTeamTidur,
      athletes: athletes.map((a) => ({
        id: a.id,
        name: a.name,
        position: a.position,
        status: a.status,
        lastAssessment: a.last_assessment_date,
        spkScore: a.spkScore,
        fisikScore: a.fisikScore,
        mentalScore: a.mentalScore,
        tidurDurasi: a.tidurDurasi,
      })),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch team overview" });
  }
});

// Get team alerts
router.get("/team/alerts", async (req, res) => {
  try {
    const teamId = getTeamId(req);
    const alerts = [];
    
    // Check balance
    const balanceRes = await pool.query(`
      WITH RankedAssessments AS (
        SELECT a.id, a.athlete_id
        FROM assessments a
        JOIN athletes ath ON a.athlete_id = ath.id
        WHERE ath.team_id = $1 AND ath.deleted_at IS NULL
        ORDER BY a.athlete_id, a.date DESC, a.id DESC
      ), Latest AS (
        SELECT DISTINCT ON (athlete_id) id, athlete_id FROM RankedAssessments
      )
      SELECT ath.id, ath.name, am.value 
      FROM assessment_metrics am
      JOIN Latest l ON am.assessment_id = l.id
      JOIN athletes ath ON l.athlete_id = ath.id
      WHERE am.metric_name = 'Keseimbangan (Y-Balance) (Cm)' AND am.value < 80
      ORDER BY am.value ASC
    `, [teamId]);
    
    if (balanceRes.rows.length > 0) {
      alerts.push({
        type: 'orange',
        title: `${balanceRes.rows.length} atlet di bawah standar keseimbangan`,
        subtitle: 'Perlu perhatian segera',
        athletes: balanceRes.rows
      });
    }

    // Check sleep
    const sleepRes = await pool.query(`
      WITH RankedAssessments AS (
        SELECT a.id, a.athlete_id
        FROM assessments a
        JOIN athletes ath ON a.athlete_id = ath.id
        WHERE ath.team_id = $1 AND ath.deleted_at IS NULL
        ORDER BY a.athlete_id, a.date DESC, a.id DESC
      ), Latest AS (
        SELECT DISTINCT ON (athlete_id) id, athlete_id FROM RankedAssessments
      )
      SELECT ath.id, ath.name, am.value 
      FROM assessment_metrics am
      JOIN Latest l ON am.assessment_id = l.id
      JOIN athletes ath ON l.athlete_id = ath.id
      WHERE am.metric_name = 'Durasi Tidur (Jam)' AND am.value < 7
      ORDER BY am.value ASC
    `, [teamId]);
    
    if (sleepRes.rows.length > 0) {
      alerts.push({
        type: 'orange',
        title: `${sleepRes.rows.length} atlet melaporkan tidur kurang`,
        subtitle: 'Durasi tidur < 7 Jam',
        athletes: sleepRes.rows
      });
    }

    // Check VO2 Max (matching both VO2 and VO₂)
    const vo2Res = await pool.query(`
      WITH RankedAssessments AS (
        SELECT a.id, a.athlete_id
        FROM assessments a
        JOIN athletes ath ON a.athlete_id = ath.id
        WHERE ath.team_id = $1 AND ath.deleted_at IS NULL
        ORDER BY a.athlete_id, a.date DESC, a.id DESC
      ), Latest AS (
        SELECT DISTINCT ON (athlete_id) id, athlete_id FROM RankedAssessments
      )
      SELECT ath.id, ath.name, am.value 
      FROM assessment_metrics am
      JOIN Latest l ON am.assessment_id = l.id
      JOIN athletes ath ON l.athlete_id = ath.id
      WHERE REPLACE(am.metric_name, '₂', '2') = 'Daya Tahan (VO2 Max) (mL/kg/min)' AND am.value < 45
      ORDER BY am.value ASC
    `, [teamId]);
    
    if (vo2Res.rows.length > 0) {
      alerts.push({
        type: 'red',
        title: `${vo2Res.rows.length} atlet VO2 Max di bawah standar`,
        subtitle: 'Daya tahan perlu ditingkatkan',
        athletes: vo2Res.rows
      });
    }

    // Check Agility
    const agilityRes = await pool.query(`
      WITH RankedAssessments AS (
        SELECT a.id, a.athlete_id
        FROM assessments a
        JOIN athletes ath ON a.athlete_id = ath.id
        WHERE ath.team_id = $1 AND ath.deleted_at IS NULL
        ORDER BY a.athlete_id, a.date DESC, a.id DESC
      ), Latest AS (
        SELECT DISTINCT ON (athlete_id) id, athlete_id FROM RankedAssessments
      )
      SELECT ath.id, ath.name, am.value 
      FROM assessment_metrics am
      JOIN Latest l ON am.assessment_id = l.id
      JOIN athletes ath ON l.athlete_id = ath.id
      WHERE am.metric_name = 'Kelincahan (Illinois) (Detik)' AND am.value > 17
      ORDER BY am.value DESC
    `, [teamId]);
    
    if (agilityRes.rows.length > 0) {
      alerts.push({
        type: 'red',
        title: `${agilityRes.rows.length} atlet kelincahan di bawah standar`,
        subtitle: 'Waktu Illinois lambat (>17 detik)',
        athletes: agilityRes.rows
      });
    }

    res.json(alerts);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch alerts" });
  }
});

module.exports = router;
