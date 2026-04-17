import { createSignal, onMount, For } from 'solid-js';
import { useAuth } from '../stores/auth';
import api from '../utils/api';

const STATUS_BADGE = {
  pending: 'badge-yellow', processing: 'badge-blue',
  completed: 'badge-green', cancelled: 'badge-red',
  shipped: 'badge-purple',
};

export default function SupplierDashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = createSignal(null);
  const [orders, setOrders] = createSignal([]);
  const [loading, setLoading] = createSignal(true);

  onMount(async () => {
    try {
      const [statsRes, ordersRes] = await Promise.all([
        api.get('/suppliers/stats'),
        api.get('/orders'),
      ]);
      setStats(statsRes.data);
      setOrders(ordersRes.data);
    } catch (_) {}
    setLoading(false);
  });

  const fmt = (n) => parseFloat(n || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const updateStatus = async (orderId, status) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { status });
      setOrders(o => o.map(x => x.id === orderId ? { ...x, status } : x));
    } catch (_) {}
  };

  if (loading()) return <div class="loading-center"><div class="spinner" /><span>Loading...</span></div>;

  const s = stats()?.stats || {};

  return (
    <div>
      <div class="page-header">
        <div>
          <h1 class="page-title">Supplier Dashboard</h1>
          <p class="page-subtitle">Welcome back, {user()?.full_name}</p>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon">📋</div>
          <div class="stat-label">Total Orders</div>
          <div class="stat-value">{s.total_orders || 0}</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">✅</div>
          <div class="stat-label">Completed</div>
          <div class="stat-value text-green">{s.completed_orders || 0}</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">⏳</div>
          <div class="stat-label">Pending</div>
          <div class="stat-value text-yellow">{s.pending_orders || 0}</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">💰</div>
          <div class="stat-label">Total Revenue</div>
          <div class="stat-value">RM {fmt(s.total_revenue)}</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">✔</div>
          <div class="stat-label">Confirmed Revenue</div>
          <div class="stat-value text-green">RM {fmt(s.confirmed_revenue)}</div>
        </div>
      </div>

      {/* Popular products */}
      {(stats()?.popularProducts || []).length > 0 && (
        <div class="card mb-4">
          <h3 class="card-title" style="margin-bottom:16px">🔥 Popular Products</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Total Ordered</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                <For each={stats()?.popularProducts}>
                  {p => (
                    <tr>
                      <td>{p.name}</td>
                      <td class="font-mono text-muted">{p.sku}</td>
                      <td>{p.total_ordered}</td>
                      <td class="font-mono text-green">RM {fmt(p.total_revenue)}</td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Incoming orders */}
      <div class="card">
        <h3 class="card-title" style="margin-bottom:16px">📥 Incoming Orders</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order #</th>
                <th>Buyer</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders().length === 0
                ? <tr><td colspan="6" style="text-align:center;padding:32px;color:var(--text3)">No orders yet</td></tr>
                : <For each={orders()}>
                  {o => (
                    <tr>
                      <td class="font-mono text-accent">{o.order_number}</td>
                      <td>{o.buyer_name}</td>
                      <td class="font-mono">RM {fmt(o.total_amount)}</td>
                      <td><span class={`badge ${STATUS_BADGE[o.status] || 'badge-gray'}`}>{o.status}</span></td>
                      <td class="text-muted">{new Date(o.created_at).toLocaleDateString()}</td>
                      <td>
                        {o.status === 'pending' && (
                          <div style="display:flex;gap:6px">
                            <button class="btn-secondary btn-sm" onClick={() => updateStatus(o.id, 'processing')}>Process</button>
                            <button class="btn-danger btn-sm" onClick={() => updateStatus(o.id, 'cancelled')}>Cancel</button>
                          </div>
                        )}
                        {o.status === 'processing' && (
                          <button class="btn-secondary btn-sm" onClick={() => updateStatus(o.id, 'shipped')}>Ship</button>
                        )}
                        {o.status === 'shipped' && (
                          <button class="btn-secondary btn-sm" onClick={() => updateStatus(o.id, 'delivered')}>Delivered</button>
                        )}
                        {o.status === 'delivered' && (
                          <button class="btn-secondary btn-sm" onClick={() => updateStatus(o.id, 'completed')}>Complete</button>
                        )}
                      </td>
                    </tr>
                  )}
                </For>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
