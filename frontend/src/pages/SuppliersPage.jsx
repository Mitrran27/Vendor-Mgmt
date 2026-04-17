import { createSignal, onMount, For, Show } from 'solid-js';
import { useAuth } from '../stores/auth';
import { useToast } from '../stores/toast';
import api from '../utils/api';

export default function SuppliersPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [suppliers, setSuppliers] = createSignal([]);
  const [loading, setLoading] = createSignal(true);
  const [showModal, setShowModal] = createSignal(false);
  const [editing, setEditing] = createSignal(null);
  const [form, setForm] = createSignal({ name:'', email:'', phone:'', address:'', city:'', country:'', website:'', description:'' });
  const [submitting, setSubmitting] = createSignal(false);
  const [search, setSearch] = createSignal('');

  onMount(async () => {
    try { const { data } = await api.get('/suppliers'); setSuppliers(data); }
    catch (_) {}
    setLoading(false);
  });

  const filtered = () => {
    const q = search().toLowerCase();
    return q ? suppliers().filter(s => s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)) : suppliers();
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ name:'', email:'', phone:'', address:'', city:'', country:'', website:'', description:'' });
    setShowModal(true);
  };

  const openEdit = (s) => {
    setEditing(s);
    setForm({ name:s.name, email:s.email, phone:s.phone||'', address:s.address||'', city:s.city||'', country:s.country||'', website:s.website||'', description:s.description||'' });
    setShowModal(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editing()) {
        const { data } = await api.put(`/suppliers/${editing().id}`, form());
        setSuppliers(s => s.map(x => x.id === data.id ? { ...x, ...data } : x));
        toast.success('Supplier updated');
      } else {
        const { data } = await api.post('/suppliers', form());
        setSuppliers(s => [data, ...s]);
        toast.success('Supplier created');
      }
      setShowModal(false);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed');
    }
    setSubmitting(false);
  };

  const fmt = n => parseFloat(n||0).toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});
  const canManage = () => ['admin','procurement'].includes(user()?.role);

  return (
    <div>
      <div class="page-header">
        <div>
          <h1 class="page-title">Suppliers</h1>
          <p class="page-subtitle">{suppliers().length} registered suppliers</p>
        </div>
        <div style="display:flex;gap:10px;align-items:center">
          <input style="width:220px" placeholder="Search suppliers..." value={search()} onInput={e => setSearch(e.target.value)} />
          {canManage() && <button class="btn-primary" onClick={openCreate}>+ Add Supplier</button>}
        </div>
      </div>

      {loading()
        ? <div class="loading-center"><div class="spinner"/><span>Loading...</span></div>
        : (
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px">
            {filtered().length === 0
              ? <div class="empty-state" style="grid-column:1/-1"><div class="empty-state-icon">🏢</div><div class="empty-state-title">No suppliers found</div></div>
              : <For each={filtered()}>
                {s => (
                  <div class="card supplier-card">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px">
                      <div>
                        <div style="font-weight:700;font-size:16px">{s.name}</div>
                        <div style="font-size:12px;color:var(--text3);margin-top:2px">{s.email}</div>
                      </div>
                      <span class={`badge ${s.status === 'active' ? 'badge-green' : 'badge-gray'}`}>{s.status}</span>
                    </div>
                    <div style="font-size:13px;color:var(--text2);display:flex;flex-direction:column;gap:4px;margin-bottom:14px">
                      {s.phone && <span>📞 {s.phone}</span>}
                      {s.city && <span>📍 {s.city}, {s.country}</span>}
                      {s.website && <span>🌐 <a href={s.website} target="_blank">{s.website}</a></span>}
                    </div>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px">
                      <div style="background:var(--bg3);border-radius:8px;padding:10px;text-align:center">
                        <div style="font-size:20px;font-weight:700;color:var(--accent)">{s.total_orders||0}</div>
                        <div style="font-size:11px;color:var(--text3)">Orders</div>
                      </div>
                      <div style="background:var(--bg3);border-radius:8px;padding:10px;text-align:center">
                        <div style="font-size:14px;font-weight:700;color:var(--green)">RM {fmt(s.total_revenue)}</div>
                        <div style="font-size:11px;color:var(--text3)">Revenue</div>
                      </div>
                    </div>
                    {canManage() && (
                      <button class="btn-secondary btn-sm w-full" onClick={() => openEdit(s)}>✏ Edit</button>
                    )}
                  </div>
                )}
              </For>
            }
          </div>
        )
      }

      <Show when={showModal()}>
        <div class="modal-overlay" onClick={() => setShowModal(false)}>
          <div class="modal modal-lg" onClick={e => e.stopPropagation()}>
            <div class="modal-header">
              <h2 class="modal-title">{editing() ? 'Edit Supplier' : 'Add Supplier'}</h2>
              <button class="btn-ghost" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={submit}>
              <div class="form-row" style="margin-bottom:14px">
                <div class="form-group">
                  <label class="form-label">Company Name *</label>
                  <input required value={form().name} onInput={e => setForm(f => ({...f, name: e.target.value}))} />
                </div>
                <div class="form-group">
                  <label class="form-label">Email *</label>
                  <input type="email" required value={form().email} onInput={e => setForm(f => ({...f, email: e.target.value}))} />
                </div>
              </div>
              <div class="form-row" style="margin-bottom:14px">
                <div class="form-group">
                  <label class="form-label">Phone</label>
                  <input value={form().phone} onInput={e => setForm(f => ({...f, phone: e.target.value}))} />
                </div>
                <div class="form-group">
                  <label class="form-label">Website</label>
                  <input value={form().website} onInput={e => setForm(f => ({...f, website: e.target.value}))} />
                </div>
              </div>
              <div class="form-group" style="margin-bottom:14px">
                <label class="form-label">Address</label>
                <input value={form().address} onInput={e => setForm(f => ({...f, address: e.target.value}))} />
              </div>
              <div class="form-row" style="margin-bottom:14px">
                <div class="form-group">
                  <label class="form-label">City</label>
                  <input value={form().city} onInput={e => setForm(f => ({...f, city: e.target.value}))} />
                </div>
                <div class="form-group">
                  <label class="form-label">Country</label>
                  <input value={form().country} onInput={e => setForm(f => ({...f, country: e.target.value}))} />
                </div>
              </div>
              <div class="form-group" style="margin-bottom:20px">
                <label class="form-label">Description</label>
                <textarea rows="3" value={form().description} onInput={e => setForm(f => ({...f, description: e.target.value}))} />
              </div>
              <div style="display:flex;gap:10px;justify-content:flex-end">
                <button type="button" class="btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" class="btn-primary" disabled={submitting()}>
                  {submitting() ? <><span class="spinner"/> Saving...</> : (editing() ? 'Update' : 'Create Supplier')}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Show>
    </div>
  );
}
