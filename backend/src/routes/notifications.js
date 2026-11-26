const express = require("express");
const { pool } = require("../database/init");
const { authenticateToken } = require("../middleware/auth");
const logger = require("../utils/logger");

const router = express.Router();
router.use(authenticateToken);

// Get notifications for current user / team
router.get("/", async (req, res) => {
  try {
    const userId = req.user.id;
    const teamIds = req.user.teams ? req.user.teams.map((t) => t.id) : [];
    const filterTeamId = req.query.teamId ? parseInt(req.query.teamId) : null;

    let query = `
      SELECT n.*, a.name as athlete_name, a.position as athlete_position
      FROM notifications n
      LEFT JOIN athletes a ON n.athlete_id = a.id
      WHERE (n.user_id = $1`;

    const params = [userId];

    if (filterTeamId) {
      params.push(filterTeamId);
      query += ` OR n.team_id = $${params.length}`;
    } else if (teamIds.length > 0) {
      const placeholders = teamIds.map((_, idx) => `$${params.length + idx + 1}`).join(", ");
      params.push(...teamIds);
      query += ` OR n.team_id IN (${placeholders})`;
    }

    query += `) ORDER BY n.created_at DESC LIMIT 50`;

    const result = await pool.query(query, params);
    
    // Also get unread count
    const unreadCount = result.rows.filter((r) => !r.is_read).length;

    res.json({
      notifications: result.rows,
      unreadCount,
    });
  } catch (error) {
    logger.error("Error fetching notifications:", error);
    res.status(500).json({ error: "Failed to fetch notifications" });
  }
});

// Mark notification as read
router.put("/:id/read", async (req, res) => {
  try {
    const notificationId = parseInt(req.params.id);
    const result = await pool.query(
      `UPDATE notifications SET is_read = TRUE WHERE id = $1 RETURNING *`,
      [notificationId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Notification not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    logger.error("Error marking notification as read:", error);
    res.status(500).json({ error: "Failed to mark notification as read" });
  }
});

// Mark all notifications as read for current user/team
router.put("/read-all", async (req, res) => {
  try {
    const userId = req.user.id;
    const teamIds = req.user.teams ? req.user.teams.map((t) => t.id) : [];

    let query = `UPDATE notifications SET is_read = TRUE WHERE user_id = $1`;
    const params = [userId];

    if (teamIds.length > 0) {
      const placeholders = teamIds.map((_, idx) => `$${params.length + idx + 1}`).join(", ");
      params.push(...teamIds);
      query += ` OR team_id IN (${placeholders})`;
    }

    await pool.query(query, params);
    res.json({ success: true, message: "All notifications marked as read" });
  } catch (error) {
    logger.error("Error marking all notifications as read:", error);
    res.status(500).json({ error: "Failed to mark all notifications as read" });
  }
});

module.exports = router;
