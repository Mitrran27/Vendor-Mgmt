const bcrypt = require('bcryptjs');
const pool = require('../config/database');
const { v4: uuidv4 } = require('uuid');

const getUsers = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.email, u.full_name, u.is_active, u.created_at, u.phone, u.avatar,
              r.name as role, s.name as supplier_name
       FROM users u
       LEFT JOIN roles r ON u.role_id = r.id
       LEFT JOIN suppliers s ON u.supplier_id = s.id
       ORDER BY u.created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const createUser = async (req, res) => {
  try {
    const { email, full_name, password, role_name, supplier_id, phone } = req.body;

    const { rows: [role] } = await pool.query('SELECT id FROM roles WHERE name = $1', [role_name]);
    if (!role) return res.status(400).json({ error: 'Invalid role' });

    const hashed = await bcrypt.hash(password || 'password123', 10);

    const { rows } = await pool.query(
      `INSERT INTO users (id, email, full_name, password, role_id, supplier_id, phone)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, email, full_name`,
      [uuidv4(), email, full_name, hashed, role.id, supplier_id || null, phone]
    );

    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(400).json({ error: 'Email already exists' });
    res.status(500).json({ error: err.message });
  }
};

const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { full_name, role_name, is_active, supplier_id, phone } = req.body;

    let roleId = null;
    if (role_name) {
      const { rows: [role] } = await pool.query('SELECT id FROM roles WHERE name = $1', [role_name]);
      if (!role) return res.status(400).json({ error: 'Invalid role' });
      roleId = role.id;
    }

    const { rows } = await pool.query(
      `UPDATE users SET 
        full_name = COALESCE($1, full_name),
        role_id = COALESCE($2, role_id),
        is_active = COALESCE($3, is_active),
        supplier_id = COALESCE($4, supplier_id),
        phone = COALESCE($5, phone),
        updated_at = NOW()
       WHERE id = $6 RETURNING id, email, full_name, is_active`,
      [full_name, roleId, is_active, supplier_id, phone, id]
    );

    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const deleteUser = async (req, res) => {
  try {
    await pool.query('UPDATE users SET is_active = false WHERE id = $1', [req.params.id]);
    res.json({ message: 'User deactivated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getRoles = async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM roles ORDER BY name');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getUsers, createUser, updateUser, deleteUser, getRoles };
