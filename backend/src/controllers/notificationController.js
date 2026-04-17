const pool = require('../config/database');

const getNotifications = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const markNotificationRead = async (req, res) => {
  try {
    await pool.query(
      'UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    res.json({ message: 'Notification marked as read' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const markAllNotificationsRead = async (req, res) => {
  try {
    await pool.query('UPDATE notifications SET is_read = true WHERE user_id = $1', [req.user.id]);
    res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getAuditLogs = async (req, res) => {
  try {
    const { limit = 100, offset = 0, user_id, action, entity_type } = req.query;
    let where = 'WHERE 1=1';
    const values = [];
    let i = 1;

    if (user_id) { where += ` AND al.user_id = $${i++}`; values.push(user_id); }
    if (action) { where += ` AND al.action ILIKE $${i++}`; values.push(`%${action}%`); }
    if (entity_type) { where += ` AND al.entity_type = $${i++}`; values.push(entity_type); }

    values.push(parseInt(limit));
    values.push(parseInt(offset));

    const { rows } = await pool.query(
      `SELECT al.*, u.full_name as user_name, u.email as user_email
       FROM audit_logs al
       LEFT JOIN users u ON al.user_id = u.id
       ${where}
       ORDER BY al.created_at DESC
       LIMIT $${i++} OFFSET $${i}`,
      values
    );

    const { rows: [countRow] } = await pool.query(
      `SELECT COUNT(*) FROM audit_logs al ${where}`,
      values.slice(0, -2)
    );

    res.json({ logs: rows, total: parseInt(countRow.count) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getNotifications, markNotificationRead, markAllNotificationsRead, getAuditLogs };
