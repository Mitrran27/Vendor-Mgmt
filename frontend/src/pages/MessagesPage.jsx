import { createSignal, onMount, For, Show } from 'solid-js';
import { useAuth } from '../stores/auth';
import { useToast } from '../stores/toast';
import api from '../utils/api';
import './MessagesPage.css';

export default function MessagesPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [messages, setMessages] = createSignal([]);
  const [users, setUsers] = createSignal([]);
  const [loading, setLoading] = createSignal(true);
  const [showCompose, setShowCompose] = createSignal(false);
  const [selected, setSelected] = createSignal(null);

  // Compose form
  const [recipientId, setRecipientId] = createSignal('');
  const [subject, setSubject] = createSignal('');
  const [body, setBody] = createSignal('');
  const [sendEmail, setSendEmail] = createSignal(false);
  const [sending, setSending] = createSignal(false);

  onMount(async () => {
    try {
      const [mRes, uRes] = await Promise.all([
        api.get('/messages'),
        api.get('/users').catch(() => ({ data: [] })),
      ]);
      setMessages(mRes.data);
      setUsers(uRes.data.filter(u => u.id !== user()?.id));
    } catch (_) {}
    setLoading(false);
  });

  const inbox = () => messages().filter(m => m.recipient_id === user()?.id);
  const sent = () => messages().filter(m => m.sender_id === user()?.id);
  const [tab, setTab] = createSignal('inbox');

  const shownMessages = () => tab() === 'inbox' ? inbox() : sent();

  const openMessage = async (msg) => {
    setSelected(msg);
    if (!msg.is_read && msg.recipient_id === user()?.id) {
      try {
        await api.patch(`/messages/${msg.id}/read`);
        setMessages(m => m.map(x => x.id === msg.id ? { ...x, is_read: true } : x));
      } catch (_) {}
    }
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!recipientId()) return toast.error('Select a recipient');
    if (!body().trim()) return toast.error('Message body required');
    setSending(true);
    try {
      const { data } = await api.post('/messages', {
        recipient_id: recipientId(), subject: subject(), body: body(), send_email: sendEmail(),
      });
      setMessages(m => [data, ...m]);
      setShowCompose(false);
      setRecipientId(''); setSubject(''); setBody(''); setSendEmail(false);
      toast.success('Message sent!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to send');
    }
    setSending(false);
  };

  return (
    <div>
      <div class="page-header">
        <div>
          <h1 class="page-title">Messages</h1>
          <p class="page-subtitle">{inbox().filter(m => !m.is_read).length} unread</p>
        </div>
        <button class="btn-primary" onClick={() => setShowCompose(true)}>✏ Compose</button>
      </div>

      <div class="messages-layout">
        {/* Message list */}
        <div class="messages-sidebar card">
          <div class="tabs" style="margin-bottom:12px">
            <button class={`tab ${tab() === 'inbox' ? 'active' : ''}`} onClick={() => setTab('inbox')}>
              Inbox {inbox().filter(m => !m.is_read).length > 0 && <span class="msg-unread-dot" />}
            </button>
            <button class={`tab ${tab() === 'sent' ? 'active' : ''}`} onClick={() => setTab('sent')}>Sent</button>
          </div>

          {loading()
            ? <div class="loading-center"><div class="spinner" /></div>
            : shownMessages().length === 0
              ? <div class="empty-state"><div class="empty-state-title">No messages</div></div>
              : <For each={shownMessages()}>
                {m => (
                  <div
                    class={`msg-item ${selected()?.id === m.id ? 'active' : ''} ${!m.is_read && m.recipient_id === user()?.id ? 'unread' : ''}`}
                    onClick={() => openMessage(m)}
                  >
                    <div class="msg-from">
                      {tab() === 'inbox' ? m.sender_name : `To: ${m.recipient_name}`}
                    </div>
                    <div class="msg-subject">{m.subject || '(no subject)'}</div>
                    <div class="msg-preview">{m.body?.slice(0, 60)}...</div>
                    <div class="msg-time">{new Date(m.created_at).toLocaleString()}</div>
                  </div>
                )}
              </For>
          }
        </div>

        {/* Message detail */}
        <div class="message-detail card">
          {selected()
            ? (
              <>
                <div class="msg-detail-header">
                  <div>
                    <h3 class="msg-detail-subject">{selected().subject || '(no subject)'}</h3>
                    <div class="msg-detail-meta">
                      <span>From: {selected().sender_name} &lt;{selected().sender_email}&gt;</span>
                      <span>·</span>
                      <span>{new Date(selected().created_at).toLocaleString()}</span>
                    </div>
                  </div>
                  <button class="btn-secondary btn-sm" onClick={() => {
                    setRecipientId(selected().sender_id);
                    setSubject(`Re: ${selected().subject || ''}`);
                    setShowCompose(true);
                  }}>↩ Reply</button>
                </div>
                <div class="msg-detail-body">{selected().body}</div>
              </>
            )
            : (
              <div class="empty-state" style="padding:80px 20px">
                <div class="empty-state-icon">💬</div>
                <div class="empty-state-title">Select a message</div>
                <div class="empty-state-sub">Choose a message from the list to read it</div>
              </div>
            )
          }
        </div>
      </div>

      {/* Compose Modal */}
      <Show when={showCompose()}>
        <div class="modal-overlay" onClick={() => setShowCompose(false)}>
          <div class="modal" onClick={e => e.stopPropagation()}>
            <div class="modal-header">
              <h2 class="modal-title">New Message</h2>
              <button class="btn-ghost" onClick={() => setShowCompose(false)}>✕</button>
            </div>
            <form onSubmit={sendMessage}>
              <div class="form-group" style="margin-bottom:12px">
                <label class="form-label">To *</label>
                <select required value={recipientId()} onInput={e => setRecipientId(e.target.value)}>
                  <option value="">Select recipient...</option>
                  <For each={users()}>
                    {u => <option value={u.id}>{u.full_name} ({u.role}) — {u.email}</option>}
                  </For>
                </select>
              </div>
              <div class="form-group" style="margin-bottom:12px">
                <label class="form-label">Subject</label>
                <input type="text" placeholder="Subject..." value={subject()} onInput={e => setSubject(e.target.value)} />
              </div>
              <div class="form-group" style="margin-bottom:16px">
                <label class="form-label">Message *</label>
                <textarea rows="6" required placeholder="Type your message..." value={body()} onInput={e => setBody(e.target.value)} />
              </div>
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:20px">
                <input type="checkbox" id="send-email" style="width:auto" checked={sendEmail()} onInput={e => setSendEmail(e.target.checked)} />
                <label for="send-email" style="font-size:13px;color:var(--text2);cursor:pointer">Also send via email (SMTP)</label>
              </div>
              <div style="display:flex;gap:10px;justify-content:flex-end">
                <button type="button" class="btn-secondary" onClick={() => setShowCompose(false)}>Cancel</button>
                <button type="submit" class="btn-primary" disabled={sending()}>
                  {sending() ? <><span class="spinner" /> Sending...</> : '📤 Send'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Show>
    </div>
  );
}
