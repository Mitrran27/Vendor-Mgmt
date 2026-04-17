import { createSignal, onMount, For } from 'solid-js';
import api from '../utils/api';
import './DashboardPage.css';

const STATUS_BADGE = {
  pending: 'badge-yellow', processing: 'badge-blue',
  completed: 'badge-green', cancelled: 'badge-red',
  shipped: 'badge-purple', delivered: 'badge-green',
};

export default function DashboardPage() {
  const [data, setData] = createSignal(null);
  const [period, setPeriod] = createSignal('monthly');
  const [loading, setLoading] = createSignal(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data: d } = await api.get(`/dashboard?period=${period()}`);
      setData(d);
    } catch (_) {}
    setLoading(false);
  };

  onMount(load);

  const handlePeriod = (p) => { setPeriod(p); load(); };

  const fmt = (n) => parseFloat(n || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div>
      <div class="page-header">
        <div>
          <h1 class="page-title">Dashboard</h1>
          <p class="page-subtitle">Overview of your procurement activity</p>
        </div>
      </div>

      {loading() ? <div class="loading-center"><div class="spinner" /><span>Loading dashboard...</span></div> : (
        <>
          {/* Stats */}
          <div class="stats-grid">
            <div class="stat-card">
              <div class="stat-icon">📋</div>
              <div class="stat-label">Total Orders</div>
              <div class="stat-value">{data()?.orderStats?.total_orders || 0}</div>
              <div class="stat-sub">{data()?.orderStats?.pending_orders || 0} pending</div>
            </div>
            <div class="stat-card">
              <div class="stat-icon">✅</div>
              <div class="stat-label">Completed</div>
              <div class="stat-value text-green">{data()?.orderStats?.completed_orders || 0}</div>
              <div class="stat-sub">{data()?.orderStats?.processing_orders || 0} processing</div>
            </div>
            <div class="stat-card">
              <div class="stat-icon">💰</div>
              <div class="stat-label">Total Spend</div>
              <div class="stat-value">RM {fmt(data()?.orderStats?.total_spend)}</div>
              <div class="stat-sub">All time</div>
            </div>
            <div class="stat-card">
              <div class="stat-icon">🏢</div>
              <div class="stat-label">Suppliers</div>
              <div class="stat-value">{data()?.supplierStats?.total_suppliers || 0}</div>
              <div class="stat-sub">{data()?.supplierStats?.active_suppliers || 0} active</div>
            </div>
            <div class="stat-card">
              <div class="stat-icon">🧾</div>
              <div class="stat-label">Invoices</div>
              <div class="stat-value">{data()?.invoiceStats?.total_invoices || 0}</div>
              <div class="stat-sub">{data()?.invoiceStats?.unpaid_invoices || 0} unpaid</div>
            </div>
            <div class="stat-card">
              <div class="stat-icon">⚠️</div>
              <div class="stat-label">Outstanding</div>
              <div class="stat-value text-yellow">RM {fmt(data()?.invoiceStats?.outstanding_amount)}</div>
              <div class="stat-sub">Unpaid invoices</div>
            </div>
          </div>

          {/* Charts area */}
          <div class="dash-grid">
            {/* Trend chart */}
            <div class="card">
              <div class="card-header">
                <h3 class="card-title">Order Trend</h3>
                <div class="period-tabs">
                  {['daily','weekly','monthly','annually'].map(p => (
                    <button
                      class={`period-tab ${period() === p ? 'active' : ''}`}
                      onClick={() => handlePeriod(p)}
                    >{p.charAt(0).toUpperCase() + p.slice(1)}</button>
                  ))}
                </div>
              </div>
              <div class="mini-chart">
                {(data()?.trend || []).length === 0
                  ? <div class="empty-state"><div class="empty-state-title">No data for this period</div></div>
                  : <BarChart data={data()?.trend || []} />
                }
              </div>
            </div>

            {/* Top suppliers */}
            <div class="card">
              <h3 class="card-title" style="margin-bottom:16px">Top Suppliers</h3>
              {(data()?.topSuppliers || []).length === 0
                ? <div class="empty-state"><div class="empty-state-title">No data</div></div>
                : <For each={data()?.topSuppliers}>
                  {(s, i) => (
                    <div class="top-supplier-row">
                      <div class="ts-rank">#{i() + 1}</div>
                      <div class="ts-info">
                        <div class="ts-name">{s.name}</div>
                        <div class="ts-orders">{s.orders} orders</div>
                      </div>
                      <div class="ts-spend">RM {fmt(s.spend)}</div>
                    </div>
                  )}
                </For>
              }
            </div>
          </div>

          {/* Recent orders */}
          <div class="card mt-4">
            <h3 class="card-title" style="margin-bottom:16px">Recent Orders</h3>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Supplier</th>
                    <th>Buyer</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {(data()?.recentOrders || []).length === 0
                    ? <tr><td colspan="6" class="text-muted" style="text-align:center;padding:32px">No orders yet</td></tr>
                    : <For each={data()?.recentOrders}>
                      {o => (
                        <tr>
                          <td class="font-mono text-accent">{o.order_number}</td>
                          <td>{o.supplier_name}</td>
                          <td>{o.buyer_name}</td>
                          <td class="font-mono">RM {fmt(o.total_amount)}</td>
                          <td><span class={`badge ${STATUS_BADGE[o.status] || 'badge-gray'}`}>{o.status}</span></td>
                          <td class="text-muted">{new Date(o.created_at).toLocaleDateString()}</td>
                        </tr>
                      )}
                    </For>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function BarChart(props) {
  const maxRevenue = () => Math.max(...props.data.map(d => parseFloat(d.revenue || 0)), 1);

  return (
    <div class="bar-chart">
      <For each={props.data}>
        {d => (
          <div class="bar-col">
            <div class="bar-value">RM {parseFloat(d.revenue || 0).toFixed(0)}</div>
            <div
              class="bar"
              style={`height:${Math.max((parseFloat(d.revenue || 0) / maxRevenue()) * 120, 4)}px`}
            />
            <div class="bar-label">{d.label}</div>
          </div>
        )}
      </For>
    </div>
  );
}
