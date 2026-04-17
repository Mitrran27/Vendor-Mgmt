import { createSignal, onMount, For, Show } from 'solid-js';
import { useAuth } from '../stores/auth';
import { useToast } from '../stores/toast';
import api from '../utils/api';
import './InvoicesPage.css';

const PAY_BADGE = { paid: 'badge-green', unpaid: 'badge-yellow', overdue: 'badge-red', partial: 'badge-purple' };

export default function InvoicesPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [invoices, setInvoices] = createSignal([]);
  const [orders, setOrders] = createSignal([]);
  const [loading, setLoading] = createSignal(true);
  const [showCreate, setShowCreate] = createSignal(false);
  const [preview, setPreview] = createSignal(null);
  const [editing, setEditing] = createSignal(false);
  const [filterStatus, setFilterStatus] = createSignal('');

  // Create form
  const [selectedOrder, setSelectedOrder] = createSignal('');
  const [taxRate, setTaxRate] = createSignal(0);
  const [discount, setDiscount] = createSignal(0);
  const [notes, setNotes] = createSignal('');
  const [terms, setTerms] = createSignal('Payment due within 30 days of invoice date.');
  const [dueDays, setDueDays] = createSignal(30);
  const [submitting, setSubmitting] = createSignal(false);

  // Edit form
  const [editTax, setEditTax] = createSignal(0);
  const [editDiscount, setEditDiscount] = createSignal(0);
  const [editNotes, setEditNotes] = createSignal('');
  const [editTerms, setEditTerms] = createSignal('');

  onMount(async () => {
    try {
      const [invRes, ordRes] = await Promise.all([
        api.get('/invoices'),
        api.get('/orders?status=completed'),
      ]);
      setInvoices(invRes.data);
      setOrders(ordRes.data.filter(o => !invRes.data.find(inv => inv.order_id === o.id)));
    } catch (_) {}
    setLoading(false);
  });

  const filtered = () => filterStatus() ? invoices().filter(i => i.payment_status === filterStatus()) : invoices();

  const createInvoice = async (e) => {
    e.preventDefault();
    if (!selectedOrder()) return toast.error('Select an order');
    setSubmitting(true);
    try {
      const { data } = await api.post(`/orders/${selectedOrder()}/invoice`, {
        tax_rate: parseFloat(taxRate()), discount: parseFloat(discount()),
        notes: notes(), terms: terms(), due_days: parseInt(dueDays()),
      });
      setInvoices(i => [data, ...i]);
      setShowCreate(false);
      toast.success(`Invoice ${data.invoice_number} created!`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed');
    }
    setSubmitting(false);
  };

  const openPreview = async (id) => {
    try {
      const { data } = await api.get(`/invoices/${id}`);
      setPreview(data);
      setEditing(false);
      setEditTax(parseFloat(data.tax_rate));
      setEditDiscount(parseFloat(data.discount));
      setEditNotes(data.notes || '');
      setEditTerms(data.terms || '');
    } catch (_) { toast.error('Failed to load invoice'); }
  };

  const saveEdit = async () => {
    try {
      const { data } = await api.put(`/invoices/${preview().id}`, {
        tax_rate: editTax(), discount: editDiscount(),
        notes: editNotes(), terms: editTerms(),
      });
      setPreview(p => ({ ...p, ...data }));
      setInvoices(inv => inv.map(i => i.id === data.id ? { ...i, ...data } : i));
      setEditing(false);
      toast.success('Invoice updated');
    } catch (_) { toast.error('Failed to update'); }
  };

  const sendInvoice = async (id) => {
    try {
      await api.post(`/invoices/${id}/send`);
      toast.success('Invoice sent via email!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Email send failed');
    }
  };

  const updatePayment = async (id, status, method) => {
    try {
      const { data } = await api.patch(`/invoices/${id}/payment`, { payment_status: status, payment_method: method });
      setInvoices(inv => inv.map(i => i.id === id ? { ...i, payment_status: data.payment_status } : i));
      if (preview()?.id === id) setPreview(p => ({ ...p, payment_status: data.payment_status }));
      toast.success('Payment status updated');
    } catch (_) { toast.error('Failed'); }
  };

  const fmt = (n) => parseFloat(n || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const canCreate = () => ['admin', 'finance', 'supplier'].includes(user()?.role);
  const canMarkPaid = () => ['admin', 'finance'].includes(user()?.role);

  return (
    <div>
      <div class="page-header">
        <div>
          <h1 class="page-title">Invoices</h1>
          <p class="page-subtitle">{invoices().length} total invoices</p>
        </div>
        <div style="display:flex;gap:10px;align-items:center">
          <select style="width:160px" value={filterStatus()} onInput={e => setFilterStatus(e.target.value)}>
            <option value="">All statuses</option>
            {['unpaid','paid','overdue','partial'].map(s => <option value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>)}
          </select>
          {canCreate() && (
            <button class="btn-primary" onClick={() => setShowCreate(true)}>+ Create Invoice</button>
          )}
        </div>
      </div>

      {loading()
        ? <div class="loading-center"><div class="spinner" /><span>Loading...</span></div>
        : (
          <div class="card">
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Order #</th>
                    <th>Supplier</th>
                    <th>Buyer</th>
                    <th>Total</th>
                    <th>Due Date</th>
                    <th>Payment</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered().length === 0
                    ? <tr><td colspan="8" style="text-align:center;padding:40px;color:var(--text3)">No invoices found</td></tr>
                    : <For each={filtered()}>
                      {inv => (
                        <tr>
                          <td class="font-mono text-accent">{inv.invoice_number}</td>
                          <td class="font-mono text-muted">{inv.order_number}</td>
                          <td>{inv.supplier_name}</td>
                          <td>{inv.buyer_name}</td>
                          <td class="font-mono">RM {fmt(inv.total_amount)}</td>
                          <td class={new Date(inv.due_date) < new Date() && inv.payment_status !== 'paid' ? 'text-red' : 'text-muted'}>
                            {new Date(inv.due_date).toLocaleDateString()}
                          </td>
                          <td><span class={`badge ${PAY_BADGE[inv.payment_status] || 'badge-gray'}`}>{inv.payment_status}</span></td>
                          <td>
                            <div style="display:flex;gap:4px">
                              <button class="btn-ghost btn-sm" onClick={() => openPreview(inv.id)}>Preview</button>
                              <button class="btn-secondary btn-sm" onClick={() => sendInvoice(inv.id)}>Send</button>
                              {canMarkPaid() && inv.payment_status !== 'paid' && (
                                <button class="btn-secondary btn-sm text-green" onClick={() => updatePayment(inv.id, 'paid', 'bank_transfer')}>Mark Paid</button>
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

      {/* Create Invoice Modal */}
      <Show when={showCreate()}>
        <div class="modal-overlay" onClick={() => setShowCreate(false)}>
          <div class="modal" onClick={e => e.stopPropagation()}>
            <div class="modal-header">
              <h2 class="modal-title">Create Invoice</h2>
              <button class="btn-ghost" onClick={() => setShowCreate(false)}>✕</button>
            </div>
            <form onSubmit={createInvoice}>
              <div class="form-group" style="margin-bottom:14px">
                <label class="form-label">Select Order *</label>
                <select required value={selectedOrder()} onInput={e => setSelectedOrder(e.target.value)}>
                  <option value="">Select completed order...</option>
                  <For each={orders()}>
                    {o => <option value={o.id}>{o.order_number} — {o.supplier_name} (RM {fmt(o.total_amount)})</option>}
                  </For>
                </select>
                {orders().length === 0 && <p style="font-size:12px;color:var(--text3);margin-top:4px">No completed orders without invoices</p>}
              </div>
              <div class="form-row" style="margin-bottom:14px">
                <div class="form-group">
                  <label class="form-label">Tax Rate (%)</label>
                  <input type="number" step="0.01" min="0" max="100" value={taxRate()} onInput={e => setTaxRate(e.target.value)} />
                </div>
                <div class="form-group">
                  <label class="form-label">Discount (RM)</label>
                  <input type="number" step="0.01" min="0" value={discount()} onInput={e => setDiscount(e.target.value)} />
                </div>
              </div>
              <div class="form-group" style="margin-bottom:14px">
                <label class="form-label">Payment Due (days)</label>
                <input type="number" min="1" value={dueDays()} onInput={e => setDueDays(e.target.value)} />
              </div>
              <div class="form-group" style="margin-bottom:14px">
                <label class="form-label">Notes</label>
                <textarea rows="2" value={notes()} onInput={e => setNotes(e.target.value)} />
              </div>
              <div class="form-group" style="margin-bottom:20px">
                <label class="form-label">Payment Terms</label>
                <textarea rows="2" value={terms()} onInput={e => setTerms(e.target.value)} />
              </div>
              <div style="display:flex;gap:10px;justify-content:flex-end">
                <button type="button" class="btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" class="btn-primary" disabled={submitting()}>
                  {submitting() ? <><span class="spinner" /> Creating...</> : 'Create Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Show>

      {/* Invoice Preview / Edit Modal */}
      <Show when={preview()}>
        <div class="modal-overlay" onClick={() => setPreview(null)}>
          <div class="modal modal-xl" onClick={e => e.stopPropagation()}>
            <div class="modal-header">
              <h2 class="modal-title">
                Invoice — {preview().invoice_number}
                <span class={`badge ${PAY_BADGE[preview().payment_status] || 'badge-gray'}`} style="margin-left:10px">{preview().payment_status}</span>
              </h2>
              <div style="display:flex;gap:8px">
                {!editing() && canCreate() && (
                  <button class="btn-secondary btn-sm" onClick={() => setEditing(true)}>✏ Edit</button>
                )}
                {editing() && (
                  <>
                    <button class="btn-secondary btn-sm" onClick={() => setEditing(false)}>Cancel</button>
                    <button class="btn-primary btn-sm" onClick={saveEdit}>Save</button>
                  </>
                )}
                <button class="btn-secondary btn-sm" onClick={() => sendInvoice(preview().id)}>📧 Send</button>
                {canMarkPaid() && preview().payment_status !== 'paid' && (
                  <button class="btn-secondary btn-sm text-green" onClick={() => updatePayment(preview().id, 'paid', 'bank_transfer')}>✓ Mark Paid</button>
                )}
                <button class="btn-ghost btn-sm" onClick={() => setPreview(null)}>✕</button>
              </div>
            </div>

            <div class="invoice-preview">
              {/* Header */}
              <div class="inv-header">
                <div>
                  <h2 class="inv-title">INVOICE</h2>
                  <div class="inv-number">{preview().invoice_number}</div>
                </div>
                <div class="inv-meta">
                  <div><span class="inv-label">Issue Date:</span> {new Date(preview().issue_date).toLocaleDateString()}</div>
                  <div><span class="inv-label">Due Date:</span> {new Date(preview().due_date).toLocaleDateString()}</div>
                  <div><span class="inv-label">Order:</span> {preview().order_number}</div>
                </div>
              </div>

              {/* Parties */}
              <div class="inv-parties">
                <div class="inv-party">
                  <div class="inv-party-label">FROM</div>
                  <div class="inv-party-name">{preview().supplier_name}</div>
                  <div class="inv-party-detail">{preview().supplier_email}</div>
                  <div class="inv-party-detail">{preview().supplier_address}</div>
                  <div class="inv-party-detail">{preview().supplier_phone}</div>
                </div>
                <div class="inv-party">
                  <div class="inv-party-label">TO</div>
                  <div class="inv-party-name">{preview().buyer_name}</div>
                  <div class="inv-party-detail">{preview().buyer_email}</div>
                  {preview().delivery_address && <div class="inv-party-detail">{preview().delivery_address}</div>}
                </div>
              </div>

              {/* Items table */}
              <table class="inv-table">
                <thead>
                  <tr>
                    <th>Description</th>
                    <th>SKU</th>
                    <th>Unit</th>
                    <th style="text-align:right">Qty</th>
                    <th style="text-align:right">Unit Price</th>
                    <th style="text-align:right">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  <For each={preview().items}>
                    {item => (
                      <tr>
                        <td>{item.product_name}</td>
                        <td class="font-mono" style="color:var(--text3)">{item.sku}</td>
                        <td>{item.unit}</td>
                        <td style="text-align:right">{item.quantity}</td>
                        <td style="text-align:right" class="font-mono">RM {fmt(item.unit_price)}</td>
                        <td style="text-align:right" class="font-mono">RM {fmt(item.subtotal)}</td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>

              {/* Totals */}
              <div class="inv-totals">
                <div class="inv-total-row">
                  <span>Subtotal</span>
                  <span class="font-mono">RM {fmt(preview().subtotal)}</span>
                </div>
                {editing() ? (
                  <>
                    <div class="inv-total-row">
                      <span>Tax Rate (%)</span>
                      <input type="number" style="width:80px;text-align:right" value={editTax()} onInput={e => setEditTax(parseFloat(e.target.value))} />
                    </div>
                    <div class="inv-total-row">
                      <span>Discount (RM)</span>
                      <input type="number" style="width:100px;text-align:right" value={editDiscount()} onInput={e => setEditDiscount(parseFloat(e.target.value))} />
                    </div>
                  </>
                ) : (
                  <>
                    {parseFloat(preview().tax_rate) > 0 && (
                      <div class="inv-total-row">
                        <span>Tax ({preview().tax_rate}%)</span>
                        <span class="font-mono">RM {fmt(preview().tax_amount)}</span>
                      </div>
                    )}
                    {parseFloat(preview().discount) > 0 && (
                      <div class="inv-total-row">
                        <span>Discount</span>
                        <span class="font-mono text-red">— RM {fmt(preview().discount)}</span>
                      </div>
                    )}
                  </>
                )}
                <div class="inv-total-row inv-grand-total">
                  <span>Total</span>
                  <span class="font-mono">RM {fmt(preview().total_amount)}</span>
                </div>
              </div>

              {/* Notes & Terms */}
              {editing() ? (
                <div style="margin-top:16px;display:grid;grid-template-columns:1fr 1fr;gap:16px">
                  <div class="form-group">
                    <label class="form-label">Notes</label>
                    <textarea rows="3" value={editNotes()} onInput={e => setEditNotes(e.target.value)} />
                  </div>
                  <div class="form-group">
                    <label class="form-label">Payment Terms</label>
                    <textarea rows="3" value={editTerms()} onInput={e => setEditTerms(e.target.value)} />
                  </div>
                </div>
              ) : (
                <div class="inv-footer">
                  {preview().notes && <div class="inv-notes"><strong>Notes:</strong> {preview().notes}</div>}
                  {preview().terms && <div class="inv-terms">{preview().terms}</div>}
                </div>
              )}
            </div>
          </div>
        </div>
      </Show>
    </div>
  );
}
