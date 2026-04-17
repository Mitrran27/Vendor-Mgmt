const pool = require('../config/database');
const { v4: uuidv4 } = require('uuid');

const getProducts = async (req, res) => {
  try {
    const { supplier_id, category, is_active } = req.query;
    let whereClause = 'WHERE 1=1';
    const values = [];
    let i = 1;

    if (supplier_id) { whereClause += ` AND p.supplier_id = $${i++}`; values.push(supplier_id); }
    if (category) { whereClause += ` AND p.category = $${i++}`; values.push(category); }
    if (is_active !== undefined) { whereClause += ` AND p.is_active = $${i++}`; values.push(is_active === 'true'); }

    const { rows } = await pool.query(
      `SELECT p.*, s.name as supplier_name
       FROM products p
       LEFT JOIN suppliers s ON p.supplier_id = s.id
       ${whereClause}
       ORDER BY p.created_at DESC`,
      values
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getProduct = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.*, s.name as supplier_name FROM products p LEFT JOIN suppliers s ON p.supplier_id = s.id WHERE p.id = $1`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Product not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const createProduct = async (req, res) => {
  try {
    const { name, description, category, unit, unit_price, moq, stock_quantity, sku } = req.body;
    const supplier_id = req.user.supplier_id || req.body.supplier_id;

    const { rows } = await pool.query(
      `INSERT INTO products (id, supplier_id, name, description, category, unit, unit_price, moq, stock_quantity, sku)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [uuidv4(), supplier_id, name, description, category, unit, unit_price, moq || 1, stock_quantity || 0, sku]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const fields = ['name', 'description', 'category', 'unit', 'unit_price', 'moq', 'stock_quantity', 'sku', 'is_active'];
    const updates = [];
    const values = [];
    let i = 1;

    fields.forEach(f => {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = $${i++}`);
        values.push(req.body[f]);
      }
    });
    updates.push(`updated_at = NOW()`);
    values.push(id);

    const { rows } = await pool.query(
      `UPDATE products SET ${updates.join(', ')} WHERE id = $${i} RETURNING *`,
      values
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const deleteProduct = async (req, res) => {
  try {
    await pool.query('UPDATE products SET is_active = false WHERE id = $1', [req.params.id]);
    res.json({ message: 'Product deactivated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getCategories = async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT DISTINCT category FROM products WHERE category IS NOT NULL ORDER BY category');
    res.json(rows.map(r => r.category));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getProducts, getProduct, createProduct, updateProduct, deleteProduct, getCategories };
