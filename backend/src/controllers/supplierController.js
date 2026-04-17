const pool = require('../config/database');
const { v4: uuidv4 } = require('uuid');

const getSuppliers = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT s.*, 
        COUNT(DISTINCT o.id) as total_orders,
        COUNT(DISTINCT p.id) as total_products,
        COALESCE(SUM(o.total_amount) FILTER (WHERE o.status = 'completed'), 0) as total_revenue
       FROM suppliers s
       LEFT JOIN orders o ON s.id = o.supplier_id
       LEFT JOIN products p ON s.id = p.supplier_id
       GROUP BY s.id
       ORDER BY s.created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getSupplier = async (req, res) => {
  try {
    const { id } = req.params;
    const { rows } = await pool.query(
      `SELECT s.*, 
        COUNT(DISTINCT o.id) as total_orders,
        COUNT(DISTINCT p.id) as total_products,
        COALESCE(SUM(o.total_amount), 0) as total_revenue
       FROM suppliers s
       LEFT JOIN orders o ON s.id = o.supplier_id
       LEFT JOIN products p ON s.id = p.supplier_id
       WHERE s.id = $1
       GROUP BY s.id`,
      [id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Supplier not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const createSupplier = async (req, res) => {
  try {
    const { name, email, phone, address, city, country, website, description } = req.body;
    const { rows } = await pool.query(
      `INSERT INTO suppliers (id, name, email, phone, address, city, country, website, description)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [uuidv4(), name, email, phone, address, city, country, website, description]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(400).json({ error: 'Supplier email already exists' });
    res.status(500).json({ error: err.message });
  }
};

const updateSupplier = async (req, res) => {
  try {
    const { id } = req.params;
    const fields = ['name', 'email', 'phone', 'address', 'city', 'country', 'website', 'description', 'status'];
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
      `UPDATE suppliers SET ${updates.join(', ')} WHERE id = $${i} RETURNING *`,
      values
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getSupplierStats = async (req, res) => {
  try {
    const supplierId = req.user.supplier_id || req.params.id;
    if (!supplierId) return res.status(400).json({ error: 'No supplier associated' });

    const { rows: [stats] } = await pool.query(
      `SELECT 
        COUNT(DISTINCT o.id) as total_orders,
        COUNT(DISTINCT o.id) FILTER (WHERE o.status = 'completed') as completed_orders,
        COUNT(DISTINCT o.id) FILTER (WHERE o.status = 'pending') as pending_orders,
        COUNT(DISTINCT o.id) FILTER (WHERE o.status = 'processing') as processing_orders,
        COALESCE(SUM(o.total_amount), 0) as total_revenue,
        COALESCE(SUM(o.total_amount) FILTER (WHERE o.status = 'completed'), 0) as confirmed_revenue
       FROM orders o
       WHERE o.supplier_id = $1`,
      [supplierId]
    );

    // Popular products
    const { rows: popularProducts } = await pool.query(
      `SELECT p.name, p.sku, SUM(oi.quantity) as total_ordered, SUM(oi.subtotal) as total_revenue
       FROM order_items oi
       JOIN products p ON oi.product_id = p.id
       JOIN orders o ON oi.order_id = o.id
       WHERE o.supplier_id = $1
       GROUP BY p.id, p.name, p.sku
       ORDER BY total_ordered DESC LIMIT 5`,
      [supplierId]
    );

    // Monthly trend
    const { rows: monthlyTrend } = await pool.query(
      `SELECT 
        TO_CHAR(o.created_at, 'YYYY-MM') as month,
        COUNT(o.id) as orders,
        COALESCE(SUM(o.total_amount), 0) as revenue
       FROM orders o
       WHERE o.supplier_id = $1 AND o.created_at >= NOW() - INTERVAL '12 months'
       GROUP BY month ORDER BY month`,
      [supplierId]
    );

    // Weekly trend
    const { rows: weeklyTrend } = await pool.query(
      `SELECT 
        TO_CHAR(o.created_at, 'YYYY-IW') as week,
        TO_CHAR(MIN(o.created_at), 'Mon DD') as week_label,
        COUNT(o.id) as orders,
        COALESCE(SUM(o.total_amount), 0) as revenue
       FROM orders o
       WHERE o.supplier_id = $1 AND o.created_at >= NOW() - INTERVAL '12 weeks'
       GROUP BY week ORDER BY week`,
      [supplierId]
    );

    res.json({ stats, popularProducts, monthlyTrend, weeklyTrend });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getSuppliers, getSupplier, createSupplier, updateSupplier, getSupplierStats };
