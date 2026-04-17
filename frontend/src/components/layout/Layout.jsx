import { createSignal, createEffect, onMount } from 'solid-js';
import { Outlet, useNavigate, A } from '@solidjs/router';
import { useAuth } from '../../stores/auth';
import api from '../../utils/api';
import './Layout.css';

const NAV_ITEMS = [
  { href: '/', icon: '⬡', label: 'Dashboard', roles: ['admin', 'procurement', 'finance', 'supplier'] },
  { href: '/suppliers', icon: '🏢', label: 'Suppliers', roles: ['admin', 'procurement', 'finance'] },
  { href: '/products', icon: '📦', label: 'Products', roles: ['admin', 'procurement', 'supplier'] },
  { href: '/orders', icon: '📋', label: 'Orders', roles: ['admin', 'procurement', 'finance', 'supplier'] },
  { href: '/invoices', icon: '🧾', label: 'Invoices', roles: ['admin', 'finance', 'supplier'] },
  { href: '/messages', icon: '💬', label: 'Messages', roles: ['admin', 'procurement', 'finance', 'supplier'] },
  { href: '/users', icon: '👥', label: 'Users', roles: ['admin'] },
  { href: '/audit-logs', icon: '📜', label: 'Audit Logs', roles: ['admin'] },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = createSignal([]);
  const [unreadCount, setUnreadCount] = createSignal(0);
  const [showNotifs, setShowNotifs] = createSignal(false);
  const [sidebarOpen, setSidebarOpen] = createSignal(true);

  onMount(async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data);
      setUnreadCount(data.filter(n => !n.is_read).length);
    } catch (_) {}
  });

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    setNotifications(n => n.map(x => ({ ...x, is_read: true })));
    setUnreadCount(0);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const visibleNav = () => NAV_ITEMS.filter(n => n.roles.includes(user()?.role));

  return (
    <div class={`app-layout ${sidebarOpen() ? '' : 'sidebar-collapsed'}`}>
      {/* Sidebar */}
      <aside class="sidebar">
        <div class="sidebar-header">
          <div class="logo">
            <span class="logo-icon">⬡</span>
            <span class="logo-text">VendorMgmt</span>
          </div>
          <button class="sidebar-toggle btn-ghost" onClick={() => setSidebarOpen(!sidebarOpen())}>
            {sidebarOpen() ? '◀' : '▶'}
          </button>
        </div>

        <nav class="sidebar-nav">
          {visibleNav().map(item => (
            <A href={item.href} class="nav-item" activeClass="active" end={item.href === '/'}>
              <span class="nav-icon">{item.icon}</span>
              <span class="nav-label">{item.label}</span>
            </A>
          ))}
        </nav>

        <div class="sidebar-footer">
          <div class="user-info">
            <div class="user-avatar">{user()?.full_name?.[0]?.toUpperCase()}</div>
            <div class="user-details">
              <div class="user-name">{user()?.full_name}</div>
              <div class="user-role">{user()?.role}</div>
            </div>
          </div>
          <button class="btn-ghost btn-sm" onClick={handleLogout} title="Logout">⏻</button>
        </div>
      </aside>

      {/* Main content */}
      <div class="main-area">
        {/* Top bar */}
        <header class="topbar">
          <div class="topbar-left">
            <button class="btn-ghost" onClick={() => setSidebarOpen(!sidebarOpen())}>☰</button>
          </div>
          <div class="topbar-right">
            <div class="notif-wrapper">
              <button class="btn-ghost notif-btn" onClick={() => setShowNotifs(!showNotifs())}>
                🔔
                {unreadCount() > 0 && <span class="notif-badge">{unreadCount()}</span>}
              </button>
              {showNotifs() && (
                <div class="notif-dropdown">
                  <div class="notif-header">
                    <span>Notifications</span>
                    <button class="btn-ghost btn-sm" onClick={markAllRead}>Mark all read</button>
                  </div>
                  <div class="notif-list">
                    {notifications().length === 0
                      ? <div class="notif-empty">No notifications</div>
                      : notifications().slice(0, 10).map(n => (
                        <div class={`notif-item ${n.is_read ? '' : 'unread'}`}>
                          <div class="notif-title">{n.title}</div>
                          <div class="notif-msg">{n.message}</div>
                          <div class="notif-time">{new Date(n.created_at).toLocaleString()}</div>
                        </div>
                      ))
                    }
                  </div>
                </div>
              )}
            </div>
            <div class="topbar-user">
              <div class="user-avatar sm">{user()?.full_name?.[0]?.toUpperCase()}</div>
              <span>{user()?.full_name}</span>
            </div>
          </div>
        </header>

        <main class="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
