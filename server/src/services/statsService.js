const { pool } = require('../config/db');
const { getCalendarDate } = require('../utils/calendarDate');

/**
 * Returns full stats for the authenticated user:
 * - countsByStatus: { WISHLIST: n, APPLIED: n, ... }
 * - total: total application count
 * - recentActivity: all status changes from the past 24 hours
 * - upcomingFollowUps: applications with follow_up_on today or later
 *   using the Asia/Kolkata calendar date
 *
 * @param {number} userId
 * @returns {object}
 */
async function getStats(userId) {
  const today = getCalendarDate();
  // 1. Counts per status (run in parallel with others)
  const [countRows, recentRows, followUpRows] = await Promise.all([
    pool.query(
      `SELECT status, COUNT(*) AS count
       FROM applications
       WHERE user_id = ?
       GROUP BY status`,
      [userId]
    ),
    pool.query(
      `SELECT sh.id, sh.from_status, sh.to_status, sh.changed_at,
              a.id AS application_id, a.role,
              c.name AS company
       FROM status_history sh
       JOIN applications a ON sh.application_id = a.id
       JOIN companies    c ON a.company_id = c.id
       WHERE a.user_id = ?
         AND sh.changed_at >= UTC_TIMESTAMP() - INTERVAL 24 HOUR
       ORDER BY sh.changed_at DESC
       `,
      [userId]
    ),
    pool.query(
      `SELECT a.id, a.role, a.follow_up_on, a.status,
              c.name AS company
       FROM applications a
       JOIN companies c ON a.company_id = c.id
       WHERE a.user_id = ?
         AND a.follow_up_on IS NOT NULL
         AND a.follow_up_on >= ?
       ORDER BY a.follow_up_on ASC`,
      [userId, today]
    ),
  ]);

  // Build countsByStatus — ensure all 5 stages are present, default 0
  const ALL_STATUSES = ['WISHLIST', 'APPLIED', 'INTERVIEW', 'OFFER', 'REJECTED'];
  const countsByStatus = ALL_STATUSES.reduce((acc, s) => {
    acc[s] = 0;
    return acc;
  }, {});

  for (const row of countRows[0]) {
    countsByStatus[row.status] = Number(row.count);
  }

  const total = Object.values(countsByStatus).reduce((sum, n) => sum + n, 0);

  return {
    countsByStatus,
    total,
    recentActivity:    recentRows[0],
    upcomingFollowUps: followUpRows[0],
  };
}

module.exports = { getStats };
