const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const { rows } = await pool.query(
      `SELECT u.*, r.name as role_name, r.permissions, s.name as supplier_name
       FROM users u
       LEFT JOIN roles r ON u.role_id = r.id
       LEFT JOIN suppliers s ON u.supplier_id = s.id
       WHERE u.email = $1 AND u.is_active = true`,
      [email]
    );

    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d'
    });

    await pool.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, ip_address) VALUES ($1, 'LOGIN', 'user', $2)`,
      [user.id, req.ip]
    );

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role_name,
        permissions: user.permissions,
        supplier_id: user.supplier_id,
        supplier_name: user.supplier_name,
        avatar: user.avatar,
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

const getMe = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.*, r.name as role_name, r.permissions, s.name as supplier_name
       FROM users u
       LEFT JOIN roles r ON u.role_id = r.id
       LEFT JOIN suppliers s ON u.supplier_id = s.id
       WHERE u.id = $1`,
      [req.user.id]
    );
    const user = rows[0];
    res.json({
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role_name,
      permissions: user.permissions,
      supplier_id: user.supplier_id,
      supplier_name: user.supplier_name,
      avatar: user.avatar,
      phone: user.phone,
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
};

module.exports = { login, getMe };
