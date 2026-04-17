const pool = require('../config/database');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

async function runSeeders() {
  const client = await pool.connect();
  try {
    console.log('🌱 Running seeders...');

    // Seed roles
    await client.query(`
      INSERT INTO roles (name, permissions) VALUES
        ('admin', '["all"]'),
        ('procurement', '["orders.read","orders.create","orders.update","products.read","suppliers.read","invoices.read","messages.read","messages.create"]'),
        ('finance', '["invoices.read","invoices.create","invoices.update","orders.read","payments.read","payments.update","reports.read"]'),
        ('supplier', '["products.manage","orders.read","invoices.read","invoices.create","messages.read","messages.create","catalog.manage"]')
      ON CONFLICT (name) DO NOTHING
    `);

    // Get role IDs
    const { rows: roles } = await client.query('SELECT id, name FROM roles');
    const roleMap = {};
    roles.forEach(r => roleMap[r.name] = r.id);

    // Seed supplier
    const supplierId = uuidv4();
    await client.query(`
      INSERT INTO suppliers (id, name, email, phone, address, city, country, description, status, rating)
      VALUES ($1, 'TechParts Global', 'supplier@techparts.com', '+60-3-1234-5678',
        '123 Industrial Park', 'Petaling Jaya', 'Malaysia',
        'Leading supplier of electronic components and tech parts', 'active', 4.5)
      ON CONFLICT (email) DO NOTHING
    `, [supplierId]);

    const { rows: [sup] } = await client.query(`SELECT id FROM suppliers WHERE email = 'supplier@techparts.com'`);
    const realSupplierId = sup?.id || supplierId;

    // Seed users
    const hashedPw = await bcrypt.hash('password123', 10);

    const users = [
      { email: 'admin@vendormgmt.com', name: 'System Admin', role: 'admin', suppId: null },
      { email: 'procurement@vendormgmt.com', name: 'Alice Procurement', role: 'procurement', suppId: null },
      { email: 'finance@vendormgmt.com', name: 'Bob Finance', role: 'finance', suppId: null },
      { email: 'supplier@techparts.com', name: 'Charlie Supplier', role: 'supplier', suppId: realSupplierId },
    ];

    for (const u of users) {
      await client.query(`
        INSERT INTO users (id, email, password, full_name, role_id, supplier_id)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (email) DO NOTHING
      `, [uuidv4(), u.email, hashedPw, u.name, roleMap[u.role], u.suppId]);
    }

    // Seed products
    const products = [
      { name: 'Arduino Mega 2560', category: 'Microcontrollers', price: 35.99, moq: 5, stock: 200, unit: 'pcs', sku: 'ARD-MEGA-001' },
      { name: 'Raspberry Pi 4 Model B', category: 'Single Board Computers', price: 75.00, moq: 2, stock: 150, unit: 'pcs', sku: 'RPI-4B-001' },
      { name: 'LiPo Battery 3.7V 2000mAh', category: 'Batteries', price: 12.50, moq: 10, stock: 500, unit: 'pcs', sku: 'BAT-LIPO-001' },
      { name: 'USB-C Cable 1m', category: 'Cables', price: 5.99, moq: 20, stock: 1000, unit: 'pcs', sku: 'CAB-USBC-001' },
      { name: 'OLED Display 0.96"', category: 'Displays', price: 8.50, moq: 10, stock: 300, unit: 'pcs', sku: 'DSP-OLED-001' },
      { name: 'Soldering Service (per unit)', category: 'Services', price: 2.00, moq: 50, stock: 9999, unit: 'units', sku: 'SVC-SOLD-001' },
    ];

    for (const p of products) {
      await client.query(`
        INSERT INTO products (id, supplier_id, name, category, unit_price, moq, stock_quantity, unit, sku)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT DO NOTHING
      `, [uuidv4(), realSupplierId, p.name, p.category, p.price, p.moq, p.stock, p.unit, p.sku]);
    }

    console.log('✅ Seeding completed!');
    console.log('\n📋 Default Credentials:');
    console.log('  Admin:       admin@vendormgmt.com / password123');
    console.log('  Procurement: procurement@vendormgmt.com / password123');
    console.log('  Finance:     finance@vendormgmt.com / password123');
    console.log('  Supplier:    supplier@techparts.com / password123');

  } catch (err) {
    console.error('Seeder error:', err);
  } finally {
    client.release();
    await pool.end();
  }
}

runSeeders().catch(console.error);
