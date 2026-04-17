import { createSignal, onMount, For } from 'solid-js';
import api from '../utils/api';

export default function AuditLogsPage() {
  const [logs, setLogs] = createSignal([]);
  const [total, setTotal] = createSignal(0);
  const [loading, setLoading] = createSignal(true);
  const [page, setPage] = createSignal(0);
  const [filterAction, setFilterAction] = createSignal('');
  const [filterEntity, setFilterEntity] = createSignal('');
  const limit = 50;

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit, offset: page() * limit });
      if (filterAction()) params.set('action', filterAction());
      if (filterEntity()) params.set('entity_type', filterEntity());
      const { data } = await api.get(`/audit-logs?${params}`);
      setLogs(data.logs);
      setTotal(data.total);
    } catch (_) {}
    setLoading(false);
  };

  onMount(load);

  const ACTION_COLORS = {
    LOGIN: 'badge-blue',
    CREATE_ORDER: 'badge-green',
    UPDATE_ORDER_STATUS: 'badge-yellow',
    CREATE_SUPPLIER: 'badge-green',
    UPDATE_SUPPLIER: 'badge-yellow',
    CREATE_PRODUCT: 'badge-green',
    CREATE_USER: 'badge-green',
    DELETE_USER: 'badge-red',
  };

  return (
    <div>
      <div class="page-header">
        <div>
          <h1 class="page-title">Audit Logs</h1>
          <p class="page-subtitle">{total()} total events tracked</p>
        </div>
        <div style="display:flex;gap:10px;align-items:center">
          <input style="width:180px" placeholder="Filter by action..." value={filterAction()} onInput={e => { setFilterAction(e.target.value); setPage(0); load(); }} />
          <select style="width:150px" value={filterEntity()} onInput={e => { setFilterEntity(e.target.value); setPage(0); load(); }}>
            <option value="">All entities</option>
            {['user','supplier','product','order','invoice'].map(e => (
              <option value={e}>{e.charAt(0).toUpperCase()+e.slice(1)}</option>
            ))}
          </select>
          <button class="btn-secondary" onClick={load}>↻ Refresh</button>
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
                    <th>Time</th>
                    <th>User</th>
                    <th>Action</th>
                    <th>Entity</th>
                    <th>IP</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {logs().length === 0
                    ? <tr><td colspan="6" style="text-align:center;padding:40px;color:var(--text3)">No audit logs found</td></tr>
                    : <For each={logs()}>
                      {log => (
                        <tr>
                          <td class="font-mono text-muted" style="font-size:12px;white-space:nowrap">
                            {new Date(log.created_at).toLocaleString()}
                          </td>
                          <td>
                            <div style="font-size:13px">{log.user_name || 'System'}</div>
                            <div style="font-size:11px;color:var(--text3)">{log.user_email}</div>
                          </td>
                          <td>
                            <span class={`badge ${ACTION_COLORS[log.action] || 'badge-gray'}`} style="font-size:11px">
                              {log.action}
                            </span>
                          </td>
                          <td class="text-muted" style="font-size:13px">{log.entity_type || '—'}</td>
                          <td class="font-mono text-muted" style="font-size:12px">{log.ip_address || '—'}</td>
                          <td>
                            {log.new_values && Object.keys(JSON.parse(log.new_values || '{}')).length > 0 && (
                              <details style="font-size:12px">
                                <summary style="cursor:pointer;color:var(--accent)">View payload</summary>
                                <pre style="margin-top:8px;padding:8px;background:var(--bg3);border-radius:6px;overflow:auto;max-width:300px;font-size:11px;color:var(--text2)">
                                  {JSON.stringify(JSON.parse(log.new_values), null, 2)}
                                </pre>
                              </details>
                            )}
                          </td>
                        </tr>
                      )}
                    </For>
                  }
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {total() > limit && (
              <div style="display:flex;justify-content:center;gap:10px;margin-top:16px;padding-top:16px;border-top:1px solid var(--border)">
                <button class="btn-secondary btn-sm" disabled={page() === 0} onClick={() => { setPage(p => p - 1); load(); }}>← Prev</button>
                <span style="font-size:13px;color:var(--text2);align-self:center">
                  Page {page() + 1} of {Math.ceil(total() / limit)}
                </span>
                <button class="btn-secondary btn-sm" disabled={(page() + 1) * limit >= total()} onClick={() => { setPage(p => p + 1); load(); }}>Next →</button>
              </div>
            )}
          </div>
        )
      }
    </div>
  );
}
