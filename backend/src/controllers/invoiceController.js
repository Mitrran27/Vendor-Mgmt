const pool = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const nodemailer = require('nodemailer');

const generateInvoiceNumber = () => {
  const date = new Date();
  return `INV-${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}-${Math.floor(Math.random() * 90000) + 10000}`;
};

const getInvoices = async (req, res) => {
  try {
    let where = 'WHERE 1=1';
    const values = [];
    let i = 1;

    if (req.user.role_name === 'supplier') {
      where += ` AND i.supplier_id = $${i++}`;
      values.push(req.user.supplier_id);
    }

    if (req.query.payment_status) {
      where += ` AND i.payment_status = $${i++}`;
      values.push(req.query.payment_status);
    }

    const { rows } = await pool.query(
      `SELECT i.*, o.order_number, s.name as supplier_name, u.full_name as buyer_name, u.email as buyer_email
       FROM invoices i
       LEFT JOIN orders o ON i.order_id = o.id
       LEFT JOIN suppliers s ON i.supplier_id = s.id
       LEFT JOIN users u ON i.buyer_id = u.id
       ${where}
       ORDER BY i.created_at DESC`,
      values
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getInvoice = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT i.*, o.order_number, o.delivery_address,
        s.name as supplier_name, s.email as supplier_email, s.address as supplier_address, s.phone as supplier_phone,
        u.full_name as buyer_name, u.email as buyer_email
       FROM invoices i
       LEFT JOIN orders o ON i.order_id = o.id
       LEFT JOIN suppliers s ON i.supplier_id = s.id
       LEFT JOIN users u ON i.buyer_id = u.id
       WHERE i.id = $1`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Invoice not found' });

    const { rows: items } = await pool.query(
      `SELECT oi.*, p.name as product_name, p.sku, p.unit
       FROM order_items oi
       LEFT JOIN products p ON oi.product_id = p.id
       WHERE oi.order_id = $1`,
      [rows[0].order_id]
    );

    res.json({ ...rows[0], items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const createInvoiceFromOrder = async (req, res) => {
  try {
    const { order_id } = req.params;
    const { tax_rate = 0, discount = 0, notes, terms, due_days = 30 } = req.body;

    // Get order
    const { rows: [order] } = await pool.query('SELECT * FROM orders WHERE id = $1', [order_id]);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const subtotal = parseFloat(order.total_amount);
    const taxAmount = subtotal * (parseFloat(tax_rate) / 100);
    const total = subtotal + taxAmount - parseFloat(discount);
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + parseInt(due_days));

    const { rows } = await pool.query(
      `INSERT INTO invoices (id, invoice_number, order_id, supplier_id, buyer_id, issue_date, due_date,
        subtotal, tax_rate, tax_amount, discount, total_amount, notes, terms)
       VALUES ($1, $2, $3, $4, $5, NOW(), $6, $7, $8, $9, $10, $11, $12, $13) RETURNING *`,
      [uuidv4(), generateInvoiceNumber(), order_id, order.supplier_id, order.buyer_id,
        dueDate, subtotal, tax_rate, taxAmount, discount, total, notes, terms]
    );

    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const updateInvoice = async (req, res) => {
  try {
    const { id } = req.params;
    const fields = ['tax_rate', 'discount', 'notes', 'terms', 'due_date', 'payment_status', 'payment_method', 'payment_date'];
    const updates = [];
    const values = [];
    let i = 1;

    fields.forEach(f => {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = $${i++}`);
        values.push(req.body[f]);
      }
    });

    // Recalculate total if tax/discount changed
    if (req.body.tax_rate !== undefined || req.body.discount !== undefined) {
      const { rows: [inv] } = await pool.query('SELECT * FROM invoices WHERE id = $1', [id]);
      const taxRate = req.body.tax_rate ?? inv.tax_rate;
      const discount = req.body.discount ?? inv.discount;
      const taxAmount = inv.subtotal * (taxRate / 100);
      const total = parseFloat(inv.subtotal) + taxAmount - parseFloat(discount);
      updates.push(`tax_amount = $${i++}`);
      values.push(taxAmount);
      updates.push(`total_amount = $${i++}`);
      values.push(total);
    }

    updates.push(`updated_at = NOW()`);
    values.push(id);

    const { rows } = await pool.query(
      `UPDATE invoices SET ${updates.join(', ')} WHERE id = $${i} RETURNING *`,
      values
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const sendInvoice = async (req, res) => {
  try {
    const { id } = req.params;

    const { rows: [inv] } = await pool.query(
      `SELECT i.*, o.order_number, s.name as supplier_name, u.email as buyer_email, u.full_name as buyer_name
       FROM invoices i
       LEFT JOIN orders o ON i.order_id = o.id
       LEFT JOIN suppliers s ON i.supplier_id = s.id
       LEFT JOIN users u ON i.buyer_id = u.id
       WHERE i.id = $1`,
      [id]
    );
    if (!inv) return res.status(404).json({ error: 'Invoice not found' });

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to: inv.buyer_email,
      subject: `Invoice ${inv.invoice_number} from ${inv.supplier_name}`,
      html: `
        <h2>Invoice ${inv.invoice_number}</h2>
        <p>Dear ${inv.buyer_name},</p>
        <p>Please find your invoice for Order ${inv.order_number}.</p>
        <table border="1" cellpadding="8" style="border-collapse:collapse">
          <tr><td><strong>Invoice #</strong></td><td>${inv.invoice_number}</td></tr>
          <tr><td><strong>Order #</strong></td><td>${inv.order_number}</td></tr>
          <tr><td><strong>Total Amount</strong></td><td>RM ${parseFloat(inv.total_amount).toFixed(2)}</td></tr>
          <tr><td><strong>Due Date</strong></td><td>${new Date(inv.due_date).toLocaleDateString()}</td></tr>
        </table>
        <p>Please log in to the portal to view and pay this invoice.</p>
      `
    });

    await pool.query('UPDATE invoices SET sent_at = NOW() WHERE id = $1', [id]);
    res.json({ message: 'Invoice sent successfully' });
  } catch (err) {
    console.error('Email error:', err);
    res.status(500).json({ error: 'Failed to send invoice: ' + err.message });
  }
};

const updatePaymentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { payment_status, payment_method } = req.body;

    const { rows } = await pool.query(
      `UPDATE invoices SET payment_status = $1, payment_method = $2,
        payment_date = CASE WHEN $1 = 'paid' THEN NOW() ELSE payment_date END,
        updated_at = NOW()
       WHERE id = $3 RETURNING *`,
      [payment_status, payment_method, id]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getInvoices, getInvoice, createInvoiceFromOrder, updateInvoice, sendInvoice, updatePaymentStatus };
