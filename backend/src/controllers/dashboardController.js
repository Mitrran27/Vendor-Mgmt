const pool = require('../config/database');

const getDashboard = async (req, res) => {
  try {
    const { period = 'monthly' } = req.query;

    // Admin/procurement/finance dashboard
    const { rows: [orderStats] } = await pool.query(`
      SELECT 
        COUNT(*) as total_orders,
        COUNT(*) FILTER (WHERE status = 'completed') as completed_orders,
        COUNT(*) FILTER (WHERE status = 'pending') as pending_orders,
        COUNT(*) FILTER (WHERE status = 'processing') as processing_orders,
        COUNT(*) FILTER (WHERE status = 'cancelled') as cancelled_orders,
        COALESCE(SUM(total_amount), 0) as total_spend,
        COALESCE(SUM(total_amount) FILTER (WHERE status = 'completed'), 0) as confirmed_spend
      FROM orders
    `);

    const { rows: [supplierStats] } = await pool.query(`
      SELECT 
        COUNT(*) as total_suppliers,
        COUNT(*) FILTER (WHERE status = 'active') as active_suppliers
      FROM suppliers
    `);

    const { rows: [invoiceStats] } = await pool.query(`
      SELECT 
        COUNT(*) as total_invoices,
        COUNT(*) FILTER (WHERE payment_status = 'paid') as paid_invoices,
        COUNT(*) FILTER (WHERE payment_status = 'unpaid') as unpaid_invoices,
        COUNT(*) FILTER (WHERE payment_status = 'overdue') as overdue_invoices,
        COALESCE(SUM(total_amount) FILTER (WHERE payment_status = 'unpaid'), 0) as outstanding_amount
      FROM invoices
    `);

    // Trend data based on period
    let groupBy, dateFilter, dateFormat;
    if (period === 'daily') {
      groupBy = "TO_CHAR(created_at, 'YYYY-MM-DD')";
      dateFormat = "TO_CHAR(created_at, 'DD Mon')";
      dateFilter = "created_at >= NOW() - INTERVAL '30 days'";
    } else if (period === 'weekly') {
      groupBy = "TO_CHAR(created_at, 'YYYY-IW')";
      dateFormat = "TO_CHAR(MIN(created_at), 'Mon DD')";
      dateFilter = "created_at >= NOW() - INTERVAL '12 weeks'";
    } else if (period === 'annually') {
      groupBy = "TO_CHAR(created_at, 'YYYY')";
      dateFormat = "TO_CHAR(created_at, 'YYYY')";
      dateFilter = "created_at >= NOW() - INTERVAL '5 years'";
    } else {
      groupBy = "TO_CHAR(created_at, 'YYYY-MM')";
      dateFormat = "TO_CHAR(MIN(created_at), 'Mon YYYY')";
      dateFilter = "created_at >= NOW() - INTERVAL '12 months'";
    }

    const { rows: trend } = await pool.query(`
      SELECT 
        ${groupBy} as period,
        ${dateFormat} as label,
        COUNT(*) as orders,
        COALESCE(SUM(total_amount), 0) as revenue
      FROM orders
      WHERE ${dateFilter}
      GROUP BY ${groupBy}
      ORDER BY period
    `);

    // Top suppliers by orders
    const { rows: topSuppliers } = await pool.query(`
      SELECT s.name, COUNT(o.id) as orders, COALESCE(SUM(o.total_amount), 0) as spend
      FROM suppliers s
      LEFT JOIN orders o ON s.id = o.supplier_id
      GROUP BY s.id, s.name
      ORDER BY spend DESC LIMIT 5
    `);

    // Recent orders
    const { rows: recentOrders } = await pool.query(`
      SELECT o.order_number, o.status, o.total_amount, o.created_at,
        s.name as supplier_name, u.full_name as buyer_name
      FROM orders o
      LEFT JOIN suppliers s ON o.supplier_id = s.id
      LEFT JOIN users u ON o.buyer_id = u.id
      ORDER BY o.created_at DESC LIMIT 10
    `);

    res.json({
      orderStats,
      supplierStats,
      invoiceStats,
      trend,
      topSuppliers,
      recentOrders
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getDashboard };
