import { createSignal, onMount, For, Show } from 'solid-js';
import { useAuth } from '../stores/auth';
import { useToast } from '../stores/toast';
import api from '../utils/api';

const STATUS_BADGE = {
  pending: 'badge-yellow', processing: 'badge-blue',
  completed: 'badge-green', cancelled: 'badge-red',
  shipped: 'badge-purple', delivered: 'badge-green',
};

export default function OrdersPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [orders, setOrders] = createSignal([]);
  const [suppliers, setSuppliers] = createSignal([]);
  const [products, setProducts] = createSignal([]);
  const [loading, setLoading] = createSignal(true);
  const [showCreate, setShowCreate] = createSignal(false);
  const [showDetail, setShowDetail] = createSignal(null);
  const [filterStatus, setFilterStatus] = createSignal('');

  // Order form
  const [supplierId, setSupplierId] = createSignal('');
  const [items, setItems] = createSignal([{ product_id: '', quantity: 1 }]);
  const [notes, setNotes] = createSignal('');
  const [deliveryDate, setDeliveryDate] = createSignal('');
  const [deliveryAddress, setDeliveryAddress] = createSignal('');
  const [submitting, setSubmitting] = createSignal(false);

  onMount(async () => {
    try {
      const [oRes, sRes, pRes] = await Promise.all([
        api.get('/orders'),
        api.get('/suppliers'),
        api.get('/products?is_active=true'),
      ]);
      setOrders(oRes.data);
      setSuppliers(sRes.data);
      setProducts(pRes.data);
    } catch (_) {}
    setLoading(false);
  });

  const filteredOrders = () => filterStatus()
    ? orders().filter(o => o.status === filterStatus())
    : orders();

  const supplierProducts = () => supplierId()
    ? products().filter(p => p.supplier_id === supplierId())
    : [];

  const addItem = () => setItems(i => [...i, { product_id: '', quantity: 1 }]);
  const removeItem = (idx) => setItems(i => i.filter((_, j) => j !== idx));
  const updateItem = (idx, field, val) => {
    setItems(i => i.map((item, j) => j === idx ? { ...item, [field]: val } : item));
  };

  const calcTotal = () => {
    return items().reduce((sum, item) => {
      const p = products().find(x => x.id === item.product_id);
      return sum + (p ? p.unit_price * (item.quantity || 0) : 0);
    }, 0);
  };

  const getProductMOQ = (pid) => products().find(p => p.id === pid)?.moq || 1;

  const submitOrder = async (e) => {
    e.preventDefault();
    if (!supplierId()) return toast.error('Please select a supplier');
    const validItems = items().filter(i => i.product_id && i.quantity > 0);
    if (!validItems.length) return toast.error('Add at least one item');

    setSubmitting(true);
    try {
      const { data } = await api.post('/orders', {
        supplier_id: supplierId(),
        items: validItems,
        notes: notes(),
        delivery_date: deliveryDate() || undefined,
        delivery_address: deliveryAddress(),
      });
      setOrders(o => [data, ...o]);
      setShowCreate(false);
      toast.success(`Order ${data.order_number} created!`);
      // Reset form
      setSupplierId(''); setItems([{ product_id: '', quantity: 1 }]);
      setNotes(''); setDeliveryDate(''); setDeliveryAddress('');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create order');
    }
    setSubmitting(false);
  };

  const viewDetail = async (id) => {
    try {
      const { data } = await api.get(`/orders/${id}`);
      setShowDetail(data);
    } catch (_) {}
  };

  const updateStatus = async (id, status) => {
    try {
      await api.patch(`/orders/${id}/status`, { status });
      setOrders(o => o.map(x => x.id === id ? { ...x, status } : x));
      if (showDetail()?.id === id) setShowDetail(d => ({ ...d, status }));
      toast.success('Status updated');
    } catch (err) {
      toast.error('Failed to update status');
    }
  };

  const canManage = () => ['admin', 'procurement'].includes(user()?.role);

  const fmt = (n) => parseFloat(n || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div>
      <div class="page-header">
        <div>
          <h1 class="page-title">Orders</h1>
          <p class="page-subtitle">{orders().length} total orders</p>
        </div>
        <div style="display:flex;gap:10px;align-items:center">
          <select style="width:160px" value={filterStatus()} onInput={e => setFilterStatus(e.target.value)}>
            <option value="">All statuses</option>
            {['pending','processing','shipped','delivered','completed','cancelled'].map(s => (
              <option value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
          {canManage() && (
            <button class="btn-primary" onClick={() => setShowCreate(true)}>+ New Order</button>
          )}
        </div>
      </div>

      {loading()
        ? <div class="loading-center"><div class="spinner" /><span>Loading orders...</span></div>
        : (
          <div class="card">
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Supplier</th>
                    <th>Buyer</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders().length === 0
                    ? <tr><td colspan="8" style="text-align:center;padding:40px;color:var(--text3)">No orders found</td></tr>
                    : <For each={filteredOrders()}>
                      {o => (
                        <tr>
                          <td>
                            <button class="btn-ghost btn-sm font-mono text-accent" onClick={() => viewDetail(o.id)}>
                              {o.order_number}
                            </button>
                          </td>
                          <td>{o.supplier_name}</td>
                          <td>{o.buyer_name}</td>
                          <td class="text-muted">{o.item_count} item(s)</td>
                          <td class="font-mono">RM {fmt(o.total_amount)}</td>
                          <td><span class={`badge ${STATUS_BADGE[o.status] || 'badge-gray'}`}>{o.status}</span></td>
                          <td class="text-muted">{new Date(o.created_at).toLocaleDateString()}</td>
                          <td>
                            <div style="display:flex;gap:4px">
                              <button class="btn-ghost btn-sm" onClick={() => viewDetail(o.id)}>View</button>
                              {user()?.role === 'supplier' && o.status === 'pending' && (
                                <button class="btn-secondary btn-sm" onClick={() => updateStatus(o.id, 'processing')}>Process</button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </For>
                  }
                </tbody>
              </table>
            </div>
          </div>
        )
      }

      {/* Create Order Modal */}
      <Show when={showCreate()}>
        <div class="modal-overlay" onClick={() => setShowCreate(false)}>
          <div class="modal modal-lg" onClick={e => e.stopPropagation()}>
            <div class="modal-header">
              <h2 class="modal-title">New Purchase Order</h2>
              <button class="btn-ghost" onClick={() => setShowCreate(false)}>✕</button>
            </div>
            <form onSubmit={submitOrder}>
              <div class="form-row" style="margin-bottom:16px">
                <div class="form-group">
                  <label class="form-label">Supplier *</label>
                  <select required value={supplierId()} onInput={e => { setSupplierId(e.target.value); setItems([{ product_id: '', quantity: 1 }]); }}>
                    <option value="">Select supplier...</option>
                    <For each={suppliers()}>
                      {s => <option value={s.id}>{s.name}</option>}
                    </For>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Delivery Date</label>
                  <input type="date" value={deliveryDate()} onInput={e => setDeliveryDate(e.target.value)} />
                </div>
              </div>

              <div class="form-group" style="margin-bottom:16px">
                <label class="form-label">Delivery Address</label>
                <input type="text" placeholder="Delivery address" value={deliveryAddress()} onInput={e => setDeliveryAddress(e.target.value)} />
              </div>

              {/* Order items */}
              <div style="margin-bottom:16px">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
                  <label class="form-label" style="margin:0">Order Items *</label>
                  <button type="button" class="btn-secondary btn-sm" onClick={addItem} disabled={!supplierId()}>+ Add Item</button>
                </div>
                <div style="display:flex;flex-direction:column;gap:8px">
                  <For each={items()}>
                    {(item, idx) => (
                      <div style="display:grid;grid-template-columns:1fr 100px 80px auto;gap:8px;align-items:center">
                        <select
                          value={item.product_id}
                          onInput={e => { updateItem(idx(), 'product_id', e.target.value); updateItem(idx(), 'quantity', getProductMOQ(e.target.value)); }}
                          disabled={!supplierId()}
                        >
                          <option value="">Select product...</option>
                          <For each={supplierProducts()}>
                            {p => <option value={p.id}>{p.name} (RM {parseFloat(p.unit_price).toFixed(2)}/{p.unit})</option>}
                          </For>
                        </select>
                        <input
                          type="number"
                          min={item.product_id ? getProductMOQ(item.product_id) : 1}
                          value={item.quantity}
                          onInput={e => updateItem(idx(), 'quantity', parseInt(e.target.value))}
                        />
                        <div class="font-mono" style="text-align:right;color:var(--text2);font-size:13px">
                          {item.product_id ? `RM ${(products().find(p => p.id === item.product_id)?.unit_price * item.quantity || 0).toFixed(2)}` : '—'}
                        </div>
                        <button type="button" class="btn-ghost btn-sm" onClick={() => removeItem(idx())} disabled={items().length === 1}>✕</button>
                      </div>
                    )}
                  </For>
                </div>
                {items().some(i => i.product_id) && (
                  <div style="text-align:right;margin-top:12px;font-weight:700;font-size:16px">
                    Total: <span class="text-accent">RM {fmt(calcTotal())}</span>
                  </div>
                )}
              </div>

              <div class="form-group" style="margin-bottom:20px">
                <label class="form-label">Notes</label>
                <textarea rows="3" placeholder="Any special instructions..." value={notes()} onInput={e => setNotes(e.target.value)} />
              </div>

              <div style="display:flex;gap:10px;justify-content:flex-end">
                <button type="button" class="btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" class="btn-primary" disabled={submitting()}>
                  {submitting() ? <span class="spinner" /> : null}
                  {submitting() ? 'Placing Order...' : 'Place Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Show>

      {/* Order Detail Modal */}
      <Show when={showDetail()}>
        <div class="modal-overlay" onClick={() => setShowDetail(null)}>
          <div class="modal modal-lg" onClick={e => e.stopPropagation()}>
            <div class="modal-header">
              <h2 class="modal-title">Order — {showDetail().order_number}</h2>
              <button class="btn-ghost" onClick={() => setShowDetail(null)}>✕</button>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:20px">
              <div>
                <div class="form-label">Supplier</div>
                <div>{showDetail().supplier_name}</div>
              </div>
              <div>
                <div class="form-label">Buyer</div>
                <div>{showDetail().buyer_name}</div>
              </div>
              <div>
                <div class="form-label">Status</div>
                <span class={`badge ${STATUS_BADGE[showDetail().status] || 'badge-gray'}`}>{showDetail().status}</span>
              </div>
              <div>
                <div class="form-label">Total</div>
                <div class="font-mono">RM {fmt(showDetail().total_amount)}</div>
              </div>
              {showDetail().delivery_date && (
                <div>
                  <div class="form-label">Delivery Date</div>
                  <div>{new Date(showDetail().delivery_date).toLocaleDateString()}</div>
                </div>
              )}
              {showDetail().delivery_address && (
                <div>
                  <div class="form-label">Delivery Address</div>
                  <div>{showDetail().delivery_address}</div>
                </div>
              )}
            </div>

            <h4 style="margin-bottom:12px;font-weight:600">Items</h4>
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Unit</th>
                  <th>Qty</th>
                  <th>Unit Price</th>
                  <th>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                <For each={showDetail().items}>
                  {i => (
                    <tr>
                      <td>{i.product_name}</td>
                      <td class="font-mono text-muted">{i.sku}</td>
                      <td>{i.unit}</td>
                      <td>{i.quantity}</td>
                      <td class="font-mono">RM {fmt(i.unit_price)}</td>
                      <td class="font-mono font-weight-600">RM {fmt(i.subtotal)}</td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>

            {showDetail().notes && (
              <div style="margin-top:16px;padding:12px;background:var(--bg3);border-radius:var(--radius)">
                <div class="form-label">Notes</div>
                <div style="margin-top:4px">{showDetail().notes}</div>
              </div>
            )}

            <div style="margin-top:20px;display:flex;gap:10px;flex-wrap:wrap">
              {user()?.role === 'supplier' && showDetail().status === 'pending' && (
                <button class="btn-secondary btn-sm" onClick={() => updateStatus(showDetail().id, 'processing')}>Mark Processing</button>
              )}
              {user()?.role === 'supplier' && showDetail().status === 'processing' && (
                <button class="btn-secondary btn-sm" onClick={() => updateStatus(showDetail().id, 'shipped')}>Mark Shipped</button>
              )}
              {(['admin','finance','supplier'].includes(user()?.role)) && (
                <button class="btn-secondary btn-sm" onClick={() => window.location.href = '/invoices'}>View Invoices</button>
              )}
            </div>
          </div>
        </div>
      </Show>
    </div>
  );
}
