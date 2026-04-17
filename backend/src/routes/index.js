const express = require('express');
const router = express.Router();
const { authenticate, authorize, auditLog } = require('../middleware/auth');

// Controllers
const authCtrl = require('../controllers/authController');
const userCtrl = require('../controllers/userController');
const supplierCtrl = require('../controllers/supplierController');
const productCtrl = require('../controllers/productController');
const orderCtrl = require('../controllers/orderController');
const invoiceCtrl = require('../controllers/invoiceController');
const messageCtrl = require('../controllers/messageController');
const notifCtrl = require('../controllers/notificationController');
const dashCtrl = require('../controllers/dashboardController');

// Auth
router.post('/auth/login', authCtrl.login);
router.get('/auth/me', authenticate, authCtrl.getMe);

// Dashboard
router.get('/dashboard', authenticate, dashCtrl.getDashboard);

// Users (admin only)
router.get('/users', authenticate, authorize('admin'), userCtrl.getUsers);
router.post('/users', authenticate, authorize('admin'), auditLog('CREATE_USER', 'user'), userCtrl.createUser);
router.put('/users/:id', authenticate, authorize('admin'), auditLog('UPDATE_USER', 'user'), userCtrl.updateUser);
router.delete('/users/:id', authenticate, authorize('admin'), auditLog('DELETE_USER', 'user'), userCtrl.deleteUser);
router.get('/roles', authenticate, userCtrl.getRoles);

// Suppliers
router.get('/suppliers', authenticate, supplierCtrl.getSuppliers);
router.get('/suppliers/stats', authenticate, supplierCtrl.getSupplierStats);
router.get('/suppliers/:id', authenticate, supplierCtrl.getSupplier);
router.post('/suppliers', authenticate, authorize('admin', 'procurement'), auditLog('CREATE_SUPPLIER', 'supplier'), supplierCtrl.createSupplier);
router.put('/suppliers/:id', authenticate, authorize('admin', 'procurement'), auditLog('UPDATE_SUPPLIER', 'supplier'), supplierCtrl.updateSupplier);
router.get('/suppliers/:id/stats', authenticate, supplierCtrl.getSupplierStats);

// Products/Catalog
router.get('/products', productCtrl.getProducts); // Public for ordering page
router.get('/products/categories', productCtrl.getCategories);
router.get('/products/:id', productCtrl.getProduct);
router.post('/products', authenticate, authorize('admin', 'supplier'), auditLog('CREATE_PRODUCT', 'product'), productCtrl.createProduct);
router.put('/products/:id', authenticate, authorize('admin', 'supplier'), auditLog('UPDATE_PRODUCT', 'product'), productCtrl.updateProduct);
router.delete('/products/:id', authenticate, authorize('admin', 'supplier'), productCtrl.deleteProduct);

// Orders
router.get('/orders', authenticate, orderCtrl.getOrders);
router.get('/orders/:id', authenticate, orderCtrl.getOrder);
router.post('/orders', authenticate, authorize('admin', 'procurement'), auditLog('CREATE_ORDER', 'order'), orderCtrl.createOrder);
router.patch('/orders/:id/status', authenticate, auditLog('UPDATE_ORDER_STATUS', 'order'), orderCtrl.updateOrderStatus);

// Invoices
router.get('/invoices', authenticate, invoiceCtrl.getInvoices);
router.get('/invoices/:id', authenticate, invoiceCtrl.getInvoice);
router.post('/orders/:order_id/invoice', authenticate, authorize('admin', 'supplier', 'finance'), invoiceCtrl.createInvoiceFromOrder);
router.put('/invoices/:id', authenticate, authorize('admin', 'supplier', 'finance'), invoiceCtrl.updateInvoice);
router.post('/invoices/:id/send', authenticate, invoiceCtrl.sendInvoice);
router.patch('/invoices/:id/payment', authenticate, authorize('admin', 'finance'), invoiceCtrl.updatePaymentStatus);

// Messages
router.get('/messages', authenticate, messageCtrl.getMessages);
router.post('/messages', authenticate, messageCtrl.sendMessage);
router.patch('/messages/:id/read', authenticate, messageCtrl.markRead);
router.get('/messages/unread-count', authenticate, messageCtrl.getUnreadCount);

// Notifications
router.get('/notifications', authenticate, notifCtrl.getNotifications);
router.patch('/notifications/:id/read', authenticate, notifCtrl.markNotificationRead);
router.patch('/notifications/read-all', authenticate, notifCtrl.markAllNotificationsRead);

// Audit Logs (admin only)
router.get('/audit-logs', authenticate, authorize('admin'), notifCtrl.getAuditLogs);

module.exports = router;
