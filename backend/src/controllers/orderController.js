const pool = require('../config/database');
const { v4: uuidv4 } = require('uuid');

const generateOrderNumber = () => {
  const date = new Date();
  const prefix = 'ORD';
  const ts = date.getFullYear().toString().slice(-2) +
    String(date.getMonth() + 1).padStart(2, '0') +
    String(date.getDate()).padStart(2, '0');
  const rand = Math.floor(Math.random() * 9000) + 1000;
  return `${prefix}-${ts}-${rand}`;
};

const getOrders = async (req, res) => {
  try {
    const { supplier_id, status, buyer_id } = req.query;
    let where = 'WHERE 1=1';
    const values = [];
    let i = 1;

    // Supplier can only see their orders
    if (req.user.role_name === 'supplier') {
      where += ` AND o.supplier_id = $${i++}`;
      values.push(req.user.supplier_id);
    } else {
      if (supplier_id) { where += ` AND o.supplier_id = $${i++}`; values.push(supplier_id); }
    }

    if (status) { where += ` AND o.status = $${i++}`; values.push(status); }
    if (buyer_id) { where += ` AND o.buyer_id = $${i++}`; values.push(buyer_id); }

    const { rows } = await pool.query(
      `SELECT o.*, 
        s.name as supplier_name,
        u.full_name as buyer_name,
        u.email as buyer_email,
        COUNT(oi.id) as item_count
       FROM orders o
       LEFT JOIN suppliers s ON o.supplier_id = s.id
       LEFT JOIN users u ON o.buyer_id = u.id
       LEFT JOIN order_items oi ON o.id = oi.order_id
       ${where}
       GROUP BY o.id, s.name, u.full_name, u.email
       ORDER BY o.created_at DESC`,
      values
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getOrder = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT o.*, s.name as supplier_name, s.email as supplier_email,
        u.full_name as buyer_name, u.email as buyer_email
       FROM orders o
       LEFT JOIN suppliers s ON o.supplier_id = s.id
       LEFT JOIN users u ON o.buyer_id = u.id
       WHERE o.id = $1`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Order not found' });

    const { rows: items } = await pool.query(
      `SELECT oi.*, p.name as product_name, p.sku, p.unit
       FROM order_items oi
       LEFT JOIN products p ON oi.product_id = p.id
       WHERE oi.order_id = $1`,
      [req.params.id]
    );

    res.json({ ...rows[0], items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const createOrder = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { supplier_id, items, notes, delivery_date, delivery_address } = req.body;

    if (!items?.length) return res.status(400).json({ error: 'Order must have items' });

    // Validate MOQ
    for (const item of items) {
      const { rows: [product] } = await client.query('SELECT * FROM products WHERE id = $1', [item.product_id]);
      if (!product) throw new Error(`Product ${item.product_id} not found`);
      if (item.quantity < product.moq) {
        throw new Error(`Quantity for "${product.name}" must be at least ${product.moq} (MOQ)`);
      }
    }

    let total = 0;
    const orderId = uuidv4();
    const orderNumber = generateOrderNumber();

    // Calculate total
    for (const item of items) {
      const { rows: [p] } = await client.query('SELECT unit_price FROM products WHERE id = $1', [item.product_id]);
      total += p.unit_price * item.quantity;
    }

    const { rows: [order] } = await client.query(
      `INSERT INTO orders (id, order_number, supplier_id, buyer_id, total_amount, notes, delivery_date, delivery_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [orderId, orderNumber, supplier_id, req.user.id, total, notes, delivery_date, delivery_address]
    );

    for (const item of items) {
      const { rows: [p] } = await client.query('SELECT unit_price FROM products WHERE id = $1', [item.product_id]);
      const subtotal = p.unit_price * item.quantity;
      await client.query(
        `INSERT INTO order_items (id, order_id, product_id, quantity, unit_price, subtotal)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [uuidv4(), orderId, item.product_id, item.quantity, p.unit_price, subtotal]
      );
    }

    // Notify supplier users
    const { rows: supplierUsers } = await client.query(
      `SELECT id FROM users WHERE supplier_id = $1 AND is_active = true`, [supplier_id]
    );
    for (const su of supplierUsers) {
      await client.query(
        `INSERT INTO notifications (id, user_id, title, message, type, reference_type, reference_id)
         VALUES ($1, $2, $3, $4, 'order', 'order', $5)`,
        [uuidv4(), su.id, 'New Order Received', `Order ${orderNumber} has been placed`, orderId]
      );
    }

    await client.query('COMMIT');
    res.status(201).json(order);
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
};

const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const validStatuses = ['pending', 'processing', 'shipped', 'delivered', 'completed', 'cancelled'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const { rows } = await pool.query(
      `UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [status, id]
    );

    // Notify buyer
    if (rows[0]) {
      await pool.query(
        `INSERT INTO notifications (id, user_id, title, message, type, reference_type, reference_id)
         VALUES ($1, $2, $3, $4, 'order', 'order', $5)`,
        [uuidv4(), rows[0].buyer_id, 'Order Status Updated',
          `Order ${rows[0].order_number} is now ${status}`, id]
      );
    }

    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getOrders, getOrder, createOrder, updateOrderStatus };
