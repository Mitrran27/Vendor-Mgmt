import { createSignal, onMount, For, Show } from 'solid-js';
import { useAuth } from '../stores/auth';
import { useToast } from '../stores/toast';
import api from '../utils/api';

export default function ProductsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [products, setProducts] = createSignal([]);
  const [suppliers, setSuppliers] = createSignal([]);
  const [categories, setCategories] = createSignal([]);
  const [loading, setLoading] = createSignal(true);
  const [showModal, setShowModal] = createSignal(false);
  const [editing, setEditing] = createSignal(null);
  const [filterCat, setFilterCat] = createSignal('');
  const [filterSupplier, setFilterSupplier] = createSignal('');
  const [search, setSearch] = createSignal('');
  const [submitting, setSubmitting] = createSignal(false);

  const emptyForm = { name:'', description:'', category:'', unit:'pcs', unit_price:'', moq:1, stock_quantity:0, sku:'' };
  const [form, setForm] = createSignal({ ...emptyForm });

  onMount(async () => {
    try {
      const [pRes, sRes, cRes] = await Promise.all([
        api.get('/products'),
        api.get('/suppliers').catch(() => ({ data: [] })),
        api.get('/products/categories'),
      ]);
      setProducts(pRes.data);
      setSuppliers(sRes.data);
      setCategories(cRes.data);
    } catch (_) {}
    setLoading(false);
  });

  const filtered = () => {
    let list = products();
    if (filterCat()) list = list.filter(p => p.category === filterCat());
    if (filterSupplier()) list = list.filter(p => p.supplier_id === filterSupplier());
    const q = search().toLowerCase();
    if (q) list = list.filter(p => p.name.toLowerCase().includes(q) || (p.sku||'').toLowerCase().includes(q));
    return list;
  };

  const openCreate = () => { setEditing(null); setForm({ ...emptyForm }); setShowModal(true); };
  const openEdit = (p) => {
    setEditing(p);
    setForm({ name:p.name, description:p.description||'', category:p.category||'', unit:p.unit||'pcs', unit_price:p.unit_price, moq:p.moq, stock_quantity:p.stock_quantity, sku:p.sku||'' });
    setShowModal(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editing()) {
        const { data } = await api.put(`/products/${editing().id}`, form());
        setProducts(p => p.map(x => x.id === data.id ? { ...x, ...data } : x));
        toast.success('Product updated');
      } else {
        const { data } = await api.post('/products', form());
        setProducts(p => [data, ...p]);
        setCategories(c => [...new Set([...c, data.category])].filter(Boolean));
        toast.success('Product created');
      }
      setShowModal(false);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed');
    }
    setSubmitting(false);
  };

  const toggleActive = async (p) => {
    try {
      const { data } = await api.put(`/products/${p.id}`, { is_active: !p.is_active });
      setProducts(ps => ps.map(x => x.id === data.id ? { ...x, ...data } : x));
      toast.success(`Product ${data.is_active ? 'activated' : 'deactivated'}`);
    } catch (_) { toast.error('Failed'); }
  };

  const fmt = n => parseFloat(n||0).toFixed(2);
  const canManage = () => ['admin','supplier'].includes(user()?.role);

  return (
    <div>
      <div class="page-header">
        <div>
          <h1 class="page-title">Products &amp; Catalog</h1>
          <p class="page-subtitle">{products().length} products</p>
        </div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <input style="width:180px" placeholder="Search..." value={search()} onInput={e => setSearch(e.target.value)} />
          <select style="width:150px" value={filterCat()} onInput={e => setFilterCat(e.target.value)}>
            <option value="">All categories</option>
            <For each={categories()}>{c => <option value={c}>{c}</option>}</For>
          </select>
          <select style="width:160px" value={filterSupplier()} onInput={e => setFilterSupplier(e.target.value)}>
            <option value="">All suppliers</option>
            <For each={suppliers()}>{s => <option value={s.id}>{s.name}</option>}</For>
          </select>
          {canManage() && <button class="btn-primary" onClick={openCreate}>+ Add Product</button>}
        </div>
      </div>

      {loading()
        ? <div class="loading-center"><div class="spinner"/><span>Loading...</span></div>
        : (
          <div class="card">
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>SKU</th>
                    <th>Category</th>
                    <th>Supplier</th>
                    <th>Unit Price</th>
                    <th>MOQ</th>
                    <th>Stock</th>
                    <th>Status</th>
                    {canManage() && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {filtered().length === 0
                    ? <tr><td colspan="9" style="text-align:center;padding:40px;color:var(--text3)">No products found</td></tr>
                    : <For each={filtered()}>
                      {p => (
                        <tr>
                          <td>
                            <div style="font-weight:500">{p.name}</div>
                            {p.description && <div style="font-size:12px;color:var(--text3)">{p.description.slice(0,50)}</div>}
                          </td>
                          <td class="font-mono text-muted">{p.sku||'—'}</td>
                          <td>{p.category || '—'}</td>
                          <td>{p.supplier_name}</td>
                          <td class="font-mono">RM {fmt(p.unit_price)}/{p.unit}</td>
                          <td>{p.moq}</td>
                          <td>
                            <span class={p.stock_quantity > 10 ? 'text-green' : p.stock_quantity > 0 ? 'text-yellow' : 'text-red'}>
                              {p.stock_quantity}
                            </span>
                          </td>
                          <td>
                            <span class={`badge ${p.is_active ? 'badge-green' : 'badge-gray'}`}>
                              {p.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          {canManage() && (
                            <td>
                              <div style="display:flex;gap:4px">
                                <button class="btn-ghost btn-sm" onClick={() => openEdit(p)}>✏</button>
                                <button class="btn-ghost btn-sm" onClick={() => toggleActive(p)}>
                                  {p.is_active ? '⏸' : '▶'}
                                </button>
                              </div>
                            </td>
                          )}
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

      <Show when={showModal()}>
        <div class="modal-overlay" onClick={() => setShowModal(false)}>
          <div class="modal modal-lg" onClick={e => e.stopPropagation()}>
            <div class="modal-header">
              <h2 class="modal-title">{editing() ? 'Edit Product' : 'Add Product'}</h2>
              <button class="btn-ghost" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={submit}>
              {user()?.role === 'admin' && !editing() && (
                <div class="form-group" style="margin-bottom:14px">
                  <label class="form-label">Supplier *</label>
                  <select required value={form().supplier_id} onInput={e => setForm(f => ({...f, supplier_id: e.target.value}))}>
                    <option value="">Select supplier...</option>
                    <For each={suppliers()}>{s => <option value={s.id}>{s.name}</option>}</For>
                  </select>
                </div>
              )}
              <div class="form-row" style="margin-bottom:14px">
                <div class="form-group">
                  <label class="form-label">Product Name *</label>
                  <input required value={form().name} onInput={e => setForm(f => ({...f, name: e.target.value}))} />
                </div>
                <div class="form-group">
                  <label class="form-label">SKU</label>
                  <input value={form().sku} onInput={e => setForm(f => ({...f, sku: e.target.value}))} />
                </div>
              </div>
              <div class="form-row" style="margin-bottom:14px">
                <div class="form-group">
                  <label class="form-label">Category</label>
                  <input value={form().category} list="cat-list" onInput={e => setForm(f => ({...f, category: e.target.value}))} />
                  <datalist id="cat-list">
                    <For each={categories()}>{c => <option value={c} />}</For>
                  </datalist>
                </div>
                <div class="form-group">
                  <label class="form-label">Unit</label>
                  <input value={form().unit} onInput={e => setForm(f => ({...f, unit: e.target.value}))} placeholder="pcs, kg, litre..." />
                </div>
              </div>
              <div class="form-row" style="margin-bottom:14px">
                <div class="form-group">
                  <label class="form-label">Unit Price (RM) *</label>
                  <input type="number" step="0.01" min="0" required value={form().unit_price} onInput={e => setForm(f => ({...f, unit_price: e.target.value}))} />
                </div>
                <div class="form-group">
                  <label class="form-label">MOQ (Min. Order Qty)</label>
                  <input type="number" min="1" value={form().moq} onInput={e => setForm(f => ({...f, moq: parseInt(e.target.value)}))} />
                </div>
              </div>
              <div class="form-group" style="margin-bottom:14px">
                <label class="form-label">Stock Quantity</label>
                <input type="number" min="0" value={form().stock_quantity} onInput={e => setForm(f => ({...f, stock_quantity: parseInt(e.target.value)}))} />
              </div>
              <div class="form-group" style="margin-bottom:20px">
                <label class="form-label">Description</label>
                <textarea rows="3" value={form().description} onInput={e => setForm(f => ({...f, description: e.target.value}))} />
              </div>
              <div style="display:flex;gap:10px;justify-content:flex-end">
                <button type="button" class="btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" class="btn-primary" disabled={submitting()}>
                  {submitting() ? <><span class="spinner"/> Saving...</> : (editing() ? 'Update' : 'Create Product')}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Show>
    </div>
  );
}
