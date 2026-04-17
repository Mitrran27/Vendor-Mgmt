import { createSignal, onMount, For, Show } from 'solid-js';
import { useToast } from '../stores/toast';
import api from '../utils/api';

export default function UsersPage() {
  const toast = useToast();
  const [users, setUsers] = createSignal([]);
  const [roles, setRoles] = createSignal([]);
  const [suppliers, setSuppliers] = createSignal([]);
  const [loading, setLoading] = createSignal(true);
  const [showModal, setShowModal] = createSignal(false);
  const [editing, setEditing] = createSignal(null);
  const [submitting, setSubmitting] = createSignal(false);

  const emptyForm = { email:'', full_name:'', password:'', role_name:'procurement', supplier_id:'', phone:'' };
  const [form, setForm] = createSignal({ ...emptyForm });

  onMount(async () => {
    try {
      const [uRes, rRes, sRes] = await Promise.all([
        api.get('/users'),
        api.get('/roles'),
        api.get('/suppliers'),
      ]);
      setUsers(uRes.data);
      setRoles(rRes.data);
      setSuppliers(sRes.data);
    } catch (_) {}
    setLoading(false);
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setShowModal(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setForm({ email: u.email, full_name: u.full_name, password: '', role_name: u.role, supplier_id: u.supplier_id||'', phone: u.phone||'' });
    setShowModal(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = { ...form() };
      if (!payload.password) delete payload.password;
      if (!payload.supplier_id) delete payload.supplier_id;

      if (editing()) {
        const { data } = await api.put(`/users/${editing().id}`, payload);
        setUsers(u => u.map(x => x.id === editing().id ? { ...x, ...data, role: payload.role_name } : x));
        toast.success('User updated');
      } else {
        const { data } = await api.post('/users', payload);
        setUsers(u => [{ ...data, role: payload.role_name }, ...u]);
        toast.success('User created — default password: password123');
      }
      setShowModal(false);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed');
    }
    setSubmitting(false);
  };

  const deactivate = async (id) => {
    if (!confirm('Deactivate this user?')) return;
    try {
      await api.delete(`/users/${id}`);
      setUsers(u => u.map(x => x.id === id ? { ...x, is_active: false } : x));
      toast.success('User deactivated');
    } catch (_) { toast.error('Failed'); }
  };

  const ROLE_COLORS = { admin: 'badge-purple', procurement: 'badge-blue', finance: 'badge-green', supplier: 'badge-yellow' };

  return (
    <div>
      <div class="page-header">
        <div>
          <h1 class="page-title">User Management</h1>
          <p class="page-subtitle">Manage users and role-based access</p>
        </div>
        <button class="btn-primary" onClick={openCreate}>+ Add User</button>
      </div>

      {loading()
        ? <div class="loading-center"><div class="spinner"/><span>Loading...</span></div>
        : (
          <div class="card">
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Supplier</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users().length === 0
                    ? <tr><td colspan="7" style="text-align:center;padding:40px;color:var(--text3)">No users</td></tr>
                    : <For each={users()}>
                      {u => (
                        <tr style={!u.is_active ? 'opacity:0.5' : ''}>
                          <td>
                            <div style="display:flex;align-items:center;gap:10px">
                              <div style="width:32px;height:32px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--purple));display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;color:#fff">
                                {u.full_name?.[0]?.toUpperCase()}
                              </div>
                              <span>{u.full_name}</span>
                            </div>
                          </td>
                          <td class="text-muted">{u.email}</td>
                          <td><span class={`badge ${ROLE_COLORS[u.role] || 'badge-gray'}`}>{u.role}</span></td>
                          <td class="text-muted">{u.supplier_name || '—'}</td>
                          <td><span class={`badge ${u.is_active ? 'badge-green' : 'badge-gray'}`}>{u.is_active ? 'Active' : 'Inactive'}</span></td>
                          <td class="text-muted">{new Date(u.created_at).toLocaleDateString()}</td>
                          <td>
                            <div style="display:flex;gap:4px">
                              <button class="btn-ghost btn-sm" onClick={() => openEdit(u)}>✏ Edit</button>
                              {u.is_active && <button class="btn-danger btn-sm" onClick={() => deactivate(u.id)}>Deactivate</button>}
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

      {/* Roles reference card */}
      <div class="card mt-4">
        <h3 style="font-weight:600;font-size:15px;margin-bottom:16px">Role Permissions Reference</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px">
          {[
            { role:'admin', color:'var(--purple)', perms:['Full system access','User management','Audit logs','All features'] },
            { role:'procurement', color:'var(--accent)', perms:['Create/manage orders','View suppliers & products','View invoices','Send messages'] },
            { role:'finance', color:'var(--green)', perms:['Manage invoices','Update payment status','View orders','Financial reports'] },
            { role:'supplier', color:'var(--yellow)', perms:['Manage own products','View incoming orders','Create invoices','Send messages'] },
          ].map(r => (
            <div style={`background:var(--bg3);border:1px solid var(--border);border-radius:10px;padding:14px;border-top:3px solid ${r.color}`}>
              <div style="font-weight:700;margin-bottom:8px;text-transform:capitalize">{r.role}</div>
              {r.perms.map(p => <div style="font-size:12px;color:var(--text2);margin-bottom:3px">· {p}</div>)}
            </div>
          ))}
        </div>
      </div>

      <Show when={showModal()}>
        <div class="modal-overlay" onClick={() => setShowModal(false)}>
          <div class="modal" onClick={e => e.stopPropagation()}>
            <div class="modal-header">
              <h2 class="modal-title">{editing() ? 'Edit User' : 'Add User'}</h2>
              <button class="btn-ghost" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={submit}>
              <div class="form-row" style="margin-bottom:14px">
                <div class="form-group">
                  <label class="form-label">Full Name *</label>
                  <input required value={form().full_name} onInput={e => setForm(f => ({...f, full_name: e.target.value}))} />
                </div>
                <div class="form-group">
                  <label class="form-label">Email *</label>
                  <input type="email" required value={form().email} onInput={e => setForm(f => ({...f, email: e.target.value}))} />
                </div>
              </div>
              <div class="form-row" style="margin-bottom:14px">
                <div class="form-group">
                  <label class="form-label">Role *</label>
                  <select value={form().role_name} onInput={e => setForm(f => ({...f, role_name: e.target.value}))}>
                    <For each={roles()}>{r => <option value={r.name}>{r.name.charAt(0).toUpperCase()+r.name.slice(1)}</option>}</For>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Phone</label>
                  <input value={form().phone} onInput={e => setForm(f => ({...f, phone: e.target.value}))} />
                </div>
              </div>
              {form().role_name === 'supplier' && (
                <div class="form-group" style="margin-bottom:14px">
                  <label class="form-label">Link to Supplier</label>
                  <select value={form().supplier_id} onInput={e => setForm(f => ({...f, supplier_id: e.target.value}))}>
                    <option value="">None</option>
                    <For each={suppliers()}>{s => <option value={s.id}>{s.name}</option>}</For>
                  </select>
                  <div style="font-size:11px;color:var(--text3);margin-top:4px">
                    When a supplier user logs in, their email is automatically associated with this supplier
                  </div>
                </div>
              )}
              {!editing() && (
                <div class="form-group" style="margin-bottom:20px">
                  <label class="form-label">Password</label>
                  <input type="password" placeholder="Leave empty for default: password123" value={form().password} onInput={e => setForm(f => ({...f, password: e.target.value}))} />
                </div>
              )}
              <div style="display:flex;gap:10px;justify-content:flex-end">
                <button type="button" class="btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" class="btn-primary" disabled={submitting()}>
                  {submitting() ? <><span class="spinner"/> Saving...</> : (editing() ? 'Update' : 'Create User')}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Show>
    </div>
  );
}
