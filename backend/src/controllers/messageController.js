const pool = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const nodemailer = require('nodemailer');

const getMessages = async (req, res) => {
  try {
    const userId = req.user.id;
    const { rows } = await pool.query(
      `SELECT m.*, 
        sender.full_name as sender_name, sender.email as sender_email,
        recipient.full_name as recipient_name, recipient.email as recipient_email,
        s.name as supplier_name
       FROM messages m
       LEFT JOIN users sender ON m.sender_id = sender.id
       LEFT JOIN users recipient ON m.recipient_id = recipient.id
       LEFT JOIN suppliers s ON m.supplier_id = s.id
       WHERE m.sender_id = $1 OR m.recipient_id = $1
       ORDER BY m.created_at DESC`,
      [userId]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const sendMessage = async (req, res) => {
  try {
    const { recipient_id, supplier_id, subject, body, parent_id, send_email } = req.body;

    const { rows } = await pool.query(
      `INSERT INTO messages (id, sender_id, recipient_id, supplier_id, subject, body, parent_id, sent_via_email)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [uuidv4(), req.user.id, recipient_id, supplier_id, subject, body, parent_id, send_email || false]
    );

    // Create notification for recipient
    if (recipient_id) {
      await pool.query(
        `INSERT INTO notifications (id, user_id, title, message, type, reference_type, reference_id)
         VALUES ($1, $2, $3, $4, 'message', 'message', $5)`,
        [uuidv4(), recipient_id, 'New Message', `New message from ${req.user.full_name}: ${subject}`, rows[0].id]
      );
    }

    // Send email if requested
    if (send_email && recipient_id) {
      const { rows: [recipient] } = await pool.query('SELECT email, full_name FROM users WHERE id = $1', [recipient_id]);
      if (recipient) {
        try {
          const transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: process.env.SMTP_PORT,
            auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
          });
          await transporter.sendMail({
            from: process.env.SMTP_FROM,
            to: recipient.email,
            subject: `[VendorMgmt] ${subject}`,
            html: `<p>From: ${req.user.full_name}</p><hr/><p>${body.replace(/\n/g, '<br/>')}</p>`
          });
        } catch (emailErr) {
          console.error('Email send failed:', emailErr.message);
        }
      }
    }

    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const markRead = async (req, res) => {
  try {
    await pool.query('UPDATE messages SET is_read = true WHERE id = $1 AND recipient_id = $2', [req.params.id, req.user.id]);
    res.json({ message: 'Marked as read' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getUnreadCount = async (req, res) => {
  try {
    const { rows: [result] } = await pool.query(
      'SELECT COUNT(*) as count FROM messages WHERE recipient_id = $1 AND is_read = false',
      [req.user.id]
    );
    res.json({ count: parseInt(result.count) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getMessages, sendMessage, markRead, getUnreadCount };
