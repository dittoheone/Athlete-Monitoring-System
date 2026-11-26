const { pool } = require("../database/init");
const logger = require("./logger");

/**
 * Trigger an automated notification in the system.
 * @param {Object} params
 * @param {number} [params.userId] - Specific user ID to notify (optional)
 * @param {number} [params.teamId] - Team ID to notify all coaches/medical staff in team (optional)
 * @param {number} [params.athleteId] - Athlete ID related to this alert (optional)
 * @param {string} params.title - Title of the notification
 * @param {string} params.message - Detailed message
 * @param {string} params.alertType - 'ACWR_SPIKE', 'HOLISTIC_DROP', 'RTP_UPDATE', 'SYSTEM'
 * @param {string} [params.priority] - 'Critical', 'High', 'Normal'
 */
async function triggerNotification({
  userId = null,
  teamId = null,
  athleteId = null,
  title,
  message,
  alertType = "SYSTEM",
  priority = "Normal",
}) {
  try {
    if (!userId && !teamId) {
      logger.warn("triggerNotification called without userId or teamId");
      return null;
    }

    const query = `
      INSERT INTO notifications (user_id, team_id, athlete_id, title, message, alert_type, priority)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *;
    `;
    const values = [userId, teamId, athleteId, title, message, alertType, priority];
    const res = await pool.query(query, values);
    logger.info(`Notification triggered: [${alertType}] ${title}`);
    return res.rows[0];
  } catch (error) {
    logger.error("Error in triggerNotification:", error);
    return null;
  }
}

module.exports = { triggerNotification };
