import { useState } from 'react';
import { login } from '../lib/adminApi';
import Logo from '../components/ui/Logo';
import Icon from '../components/ui/Icon';

/** Admin sign-in — the only entry point to the console. */
export default function AdminLogin({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      onLogin(await login(email, password));
    } catch (err) {
      setError(err.message || 'Login failed');
      setBusy(false);
    }
  };

  return (
    <div className="admin-login-wrap">
      <form className="admin-login-card" onSubmit={submit}>
        <Logo size={44} />
        <h1>Admin Console</h1>
        <p className="admin-login-sub">Sign in to manage the Aazhi catalog.</p>
        {error && (
          <div className="admin-alert" role="alert">
            <Icon name="AlertTriangle" size={15} /> {error}
          </div>
        )}
        <label className="admin-field">
          <span>Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="username"
            placeholder="you@example.com"
          />
        </label>
        <label className="admin-field">
          <span>Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            placeholder="••••••••"
          />
        </label>
        <button className="admin-btn admin-btn-primary" type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <a className="admin-login-back" href="/">← Back to website</a>
      </form>
    </div>
  );
}
