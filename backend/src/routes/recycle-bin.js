const express = require("express");
const { pool } = require("../database/init");
const { authenticateToken, authorizeRole } = require("../middleware/auth");
const { logActivity } = require("../utils/activityLogger");

const router = express.Router();
router.use(authenticateToken);

const getTeamId = (req) => req.query.teamId || (req.user.teams && req.user.teams.length > 0 ? req.user.teams[0].id : null);

// Auto-cleanup items soft-deleted for more than `days` days
async function cleanupExpiredRecycleBin(days = 30) {
  const safeDays = Math.max(1, parseInt(days) || 30);
  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const rAthletes = await client.query(
        `DELETE FROM athletes WHERE deleted_at < NOW() - INTERVAL '${safeDays} days' RETURNING id`
      );
      const rUsers = await client.query(
        `DELETE FROM users WHERE deleted_at < NOW() - INTERVAL '${safeDays} days' AND role != 'admin' RETURNING id`
      );
      const rTeams = await client.query(
        `DELETE FROM teams WHERE deleted_at < NOW() - INTERVAL '${safeDays} days' RETURNING id`
      );
      const rInjuries = await client.query(
        `DELETE FROM injury_records WHERE deleted_at < NOW() - INTERVAL '${safeDays} days' RETURNING id`
      );
      const rExercises = await client.query(
        `DELETE FROM exercise_library WHERE deleted_at < NOW() - INTERVAL '${safeDays} days' RETURNING id`
      );
      const rSchedules = await client.query(
        `DELETE FROM team_schedules WHERE deleted_at < NOW() - INTERVAL '${safeDays} days' RETURNING id`
      );

      await client.query("COMMIT");

      const totalCleaned = 
        rAthletes.rowCount + rUsers.rowCount + rTeams.rowCount + 
        rInjuries.rowCount + rExercises.rowCount + rSchedules.rowCount;

      return { totalCleaned, safeDays };
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("Auto-cleanup expired recycle bin error:", error);
    return { totalCleaned: 0, error: error.message };
  }
}

// Background auto-cleanup run once every 24 hours
const cleanupTimer = setInterval(() => {
  cleanupExpiredRecycleBin(30).catch(err => console.error("Periodic recycle bin cleanup error:", err));
}, 24 * 60 * 60 * 1000);
if (typeof cleanupTimer.unref === "function") {
  cleanupTimer.unref();
}

// Admin-only: Manual trigger to purge expired items older than `days` days
router.post("/cleanup", authorizeRole("admin"), async (req, res) => {
  try {
    const { days = 30 } = req.body;
    const result = await cleanupExpiredRecycleBin(days);
    if (req.user && req.user.id && result.totalCleaned > 0) {
      await logActivity(req.user.id, `Membersihkan ${result.totalCleaned} item kedaluwarsa (> ${result.safeDays} hari) dari Recycle Bin`, "Aktivitas", "Berhasil", req.ip);
    }
    res.json({ message: `Pembersihan selesai. ${result.totalCleaned} item telah dihapus secara permanen.`, ...result });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Gagal membersihkan item kedaluwarsa" });
  }
});

// Admin-only: Empty entire Recycle Bin or by category
router.post("/empty", authorizeRole("admin"), async (req, res) => {
  try {
    const { type = "all" } = req.body;
    const client = await pool.connect();
    let deletedCount = 0;

    try {
      await client.query("BEGIN");

      if (type === "all" || type === "athletes") {
        const r = await client.query("DELETE FROM athletes WHERE deleted_at IS NOT NULL RETURNING id");
        deletedCount += r.rowCount;
      }
      if (type === "all" || type === "users") {
        const r = await client.query("DELETE FROM users WHERE deleted_at IS NOT NULL AND id != $1 RETURNING id", [req.user.id]);
        deletedCount += r.rowCount;
      }
      if (type === "all" || type === "teams") {
        const r = await client.query("DELETE FROM teams WHERE deleted_at IS NOT NULL RETURNING id");
        deletedCount += r.rowCount;
      }
      if (type === "all" || type === "injuries") {
        const r = await client.query("DELETE FROM injury_records WHERE deleted_at IS NOT NULL RETURNING id");
        deletedCount += r.rowCount;
      }
      if (type === "all" || type === "exercises") {
        const r = await client.query("DELETE FROM exercise_library WHERE deleted_at IS NOT NULL RETURNING id");
        deletedCount += r.rowCount;
      }
      if (type === "all" || type === "schedules") {
        const r = await client.query("DELETE FROM team_schedules WHERE deleted_at IS NOT NULL RETURNING id");
        deletedCount += r.rowCount;
      }

      await client.query("COMMIT");

      if (req.user && req.user.id) {
        await logActivity(req.user.id, `Mengosongkan Recycle Bin (${type}) - ${deletedCount} item dihapus permanen`, "Aktivitas", "Berhasil", req.ip);
      }

      res.json({ message: `Berhasil mengosongkan keranjang sampah (${deletedCount} item dihapus permanen)`, deletedCount });
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("Empty recycle bin error:", error);
    res.status(500).json({ error: "Gagal mengosongkan Recycle Bin" });
  }
});

// Admin-only: Get all soft-deleted items across the system
router.get("/:type", authorizeRole("admin"), async (req, res) => {
  try {
    // Automatically purge items older than 30 days upon retrieval
    await cleanupExpiredRecycleBin(30);

    const { type } = req.params;
    let query = "";

    const qAthletes = `
      SELECT a.id, a.name, a.position as detail, a.deleted_at, a.deleted_by, u.name as deleted_by_name, COALESCE(t.name, '-') as team_name, 'athletes' as item_type, 'Atlet' as type_label
      FROM athletes a
      LEFT JOIN users u ON a.deleted_by = u.id
      LEFT JOIN teams t ON a.team_id = t.id
      WHERE a.deleted_at IS NOT NULL
    `;

    const qUsers = `
      SELECT u.id, u.name, u.role as detail, u.deleted_at, u.deleted_by, u2.name as deleted_by_name, COALESCE(string_agg(t.name, ', '), '-') as team_name, 'users' as item_type, 'Pengguna' as type_label
      FROM users u
      LEFT JOIN users u2 ON u.deleted_by = u2.id
      LEFT JOIN user_teams ut ON u.id = ut.user_id
      LEFT JOIN teams t ON ut.team_id = t.id
      WHERE u.deleted_at IS NOT NULL
      GROUP BY u.id, u.name, u.role, u.deleted_at, u.deleted_by, u2.name
    `;

    const qTeams = `
      SELECT t.id, t.name, 'Tim' as detail, t.deleted_at, t.deleted_by, u.name as deleted_by_name, '-' as team_name, 'teams' as item_type, 'Tim' as type_label
      FROM teams t
      LEFT JOIN users u ON t.deleted_by = u.id
      WHERE t.deleted_at IS NOT NULL
    `;

    const qInjuries = `
      SELECT i.id, a.name as name, i.injury_type as detail, i.deleted_at, i.deleted_by, u.name as deleted_by_name, COALESCE(t.name, '-') as team_name, 'injuries' as item_type, 'Cedera' as type_label
      FROM injury_records i
      JOIN athletes a ON i.athlete_id = a.id
      LEFT JOIN users u ON i.deleted_by = u.id
      LEFT JOIN teams t ON a.team_id = t.id
      WHERE i.deleted_at IS NOT NULL
    `;

    const qExercises = `
      SELECT e.id, e.name, e.type as detail, e.deleted_at, e.deleted_by, u.name as deleted_by_name, '-' as team_name, 'exercises' as item_type, 'Program Latihan' as type_label
      FROM exercise_library e
      LEFT JOIN users u ON e.deleted_by = u.id
      WHERE e.deleted_at IS NOT NULL
    `;

    const qSchedules = `
      SELECT s.id, s.title as name, s.session_type as detail, s.deleted_at, s.deleted_by, u.name as deleted_by_name, COALESCE(t.name, '-') as team_name, 'schedules' as item_type, 'Jadwal' as type_label
      FROM team_schedules s
      LEFT JOIN users u ON s.deleted_by = u.id
      LEFT JOIN teams t ON s.team_id = t.id
      WHERE s.deleted_at IS NOT NULL
    `;

    switch (type) {
      case "all":
        query = `${qAthletes} UNION ALL ${qUsers} UNION ALL ${qTeams} UNION ALL ${qInjuries} UNION ALL ${qExercises} UNION ALL ${qSchedules} ORDER BY deleted_at DESC`;
        break;
      case "athletes": query = `${qAthletes} ORDER BY deleted_at DESC`; break;
      case "users": query = `${qUsers} ORDER BY deleted_at DESC`; break;
      case "teams": query = `${qTeams} ORDER BY deleted_at DESC`; break;
      case "injuries": query = `${qInjuries} ORDER BY deleted_at DESC`; break;
      case "exercises": query = `${qExercises} ORDER BY deleted_at DESC`; break;
      case "schedules": query = `${qSchedules} ORDER BY deleted_at DESC`; break;
      default:
        return res.status(400).json({ error: "Invalid type" });
    }

    const result = await pool.query(query);
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch deleted items" });
  }
});

// Admin-only: Restore soft-deleted item
router.post("/:type/:id/restore", authorizeRole("admin"), async (req, res) => {
  try {
    const { type, id } = req.params;
    let tableName = "";
    let itemName = "Item";

    switch (type) {
      case "athletes": tableName = "athletes"; itemName = "Atlet"; break;
      case "users": tableName = "users"; itemName = "Pengguna"; break;
      case "teams": tableName = "teams"; itemName = "Tim"; break;
      case "injuries": tableName = "injury_records"; itemName = "Catatan Cedera"; break;
      case "exercises": tableName = "exercise_library"; itemName = "Program Latihan"; break;
      case "schedules": tableName = "team_schedules"; itemName = "Jadwal"; break;
      default:
        return res.status(400).json({ error: "Invalid type" });
    }

    // Restore by setting deleted_at to NULL
    const result = await pool.query(
      `UPDATE ${tableName} SET deleted_at = NULL, deleted_by = NULL WHERE id = $1 RETURNING id`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Item not found in Recycle Bin" });
    }

    if (req.user && req.user.id) {
      await logActivity(req.user.id, `Memulihkan ${itemName} (ID: ${id}) dari Recycle Bin`, "Aktivitas", "Berhasil", req.ip);
    }

    res.json({ message: "Item restored successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to restore item" });
  }
});

// Admin-only: Permanently delete a single item from the Recycle Bin
router.delete("/:type/:id", authorizeRole("admin"), async (req, res) => {
  try {
    const { type, id } = req.params;
    let tableName = "";
    let itemName = "Item";

    switch (type) {
      case "athletes": tableName = "athletes"; itemName = "Atlet"; break;
      case "users": tableName = "users"; itemName = "Pengguna"; break;
      case "teams": tableName = "teams"; itemName = "Tim"; break;
      case "injuries": tableName = "injury_records"; itemName = "Catatan Cedera"; break;
      case "exercises": tableName = "exercise_library"; itemName = "Program Latihan"; break;
      case "schedules": tableName = "team_schedules"; itemName = "Jadwal"; break;
      default:
        return res.status(400).json({ error: "Invalid type" });
    }

    // Safety check: Cannot permanently delete currently logged in admin user
    if (tableName === "users" && parseInt(id) === req.user.id) {
      return res.status(400).json({ error: "Tidak dapat menghapus akun administrator yang sedang aktif" });
    }

    const result = await pool.query(
      `DELETE FROM ${tableName} WHERE id = $1 AND deleted_at IS NOT NULL RETURNING id`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Item tidak ditemukan di dalam Recycle Bin" });
    }

    if (req.user && req.user.id) {
      await logActivity(req.user.id, `Menghapus permanen ${itemName} (ID: ${id}) dari Recycle Bin`, "Aktivitas", "Berhasil", req.ip);
    }

    res.json({ message: `${itemName} berhasil dihapus secara permanen` });
  } catch (error) {
    console.error("Permanent delete error:", error);
    res.status(500).json({ error: "Gagal menghapus item secara permanen" });
  }
});

module.exports = router;
