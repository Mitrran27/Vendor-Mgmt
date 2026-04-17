import { createSignal } from 'solid-js';
import { useNavigate } from '@solidjs/router';
import { useAuth } from '../stores/auth';
import './LoginPage.css';

export default function LoginPage() {
  const [email, setEmail] = createSignal('');
  const [password, setPassword] = createSignal('');
  const [error, setError] = createSignal('');
  const { login, loading } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const result = await login(email(), password());
    if (result.ok) navigate('/');
    else setError(result.error);
  };

  const fillDemo = (role) => {
    const creds = {
      admin: ['admin@vendormgmt.com', 'password123'],
      procurement: ['procurement@vendormgmt.com', 'password123'],
      finance: ['finance@vendormgmt.com', 'password123'],
      supplier: ['supplier@techparts.com', 'password123'],
    };
    setEmail(creds[role][0]);
    setPassword(creds[role][1]);
  };

  return (
    <div class="login-page">
      <div class="login-bg" />
      <div class="login-card">
        <div class="login-logo">
          <span class="login-logo-icon">⬡</span>
          <h1>VendorMgmt</h1>
          <p>Supplier Management System</p>
        </div>

        <form onSubmit={handleSubmit} class="login-form">
          {error() && <div class="login-error">{error()}</div>}

          <div class="form-group">
            <label class="form-label">Email</label>
            <input
              type="email" required
              value={email()} onInput={e => setEmail(e.target.value)}
              placeholder="your@email.com"
            />
          </div>

          <div class="form-group">
            <label class="form-label">Password</label>
            <input
              type="password" required
              value={password()} onInput={e => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <button type="submit" class="btn-primary w-full btn-lg" disabled={loading()}>
            {loading() ? <span class="spinner" /> : null}
            {loading() ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div class="demo-section">
          <p class="demo-label">Demo accounts:</p>
          <div class="demo-btns">
            <button class="demo-btn" onClick={() => fillDemo('admin')}>Admin</button>
            <button class="demo-btn" onClick={() => fillDemo('procurement')}>Procurement</button>
            <button class="demo-btn" onClick={() => fillDemo('finance')}>Finance</button>
            <button class="demo-btn" onClick={() => fillDemo('supplier')}>Supplier</button>
          </div>
        </div>

        <p class="catalog-link">
          <a href="/catalog">View public product catalog →</a>
        </p>
      </div>
    </div>
  );
}
