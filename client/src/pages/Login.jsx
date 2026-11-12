import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);

    try {
      const user = await login(form.username, form.password);
      navigate(user.mustChangePassword ? '/change-password' : '/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-cdrd-background">
      <div className="bg-cdrd-navy px-8 py-3 text-xs text-white">
        CENTRE FOR DEFENCE RESEARCH AND DEVELOPMENT
      </div>
      <div className="h-1 bg-cdrd-orange" />

      <main className="cdrd-card mx-auto mt-12 w-[calc(100%_-_2rem)] max-w-md sm:mt-20 sm:p-8">
        <h1 className="cdrd-page-title">CDRD Knowledge Hub</h1>
        <p className="mt-2 text-sm text-cdrd-secondary-text">Internal Personnel Sign In</p>

        <form onSubmit={submit} className="mt-8 space-y-5">
          <div>
            <label htmlFor="username" className="mb-2 block text-sm font-medium">Username</label>
            <input
              id="username"
              required
              autoComplete="username"
              className="cdrd-control"
              value={form.username}
              onChange={e => setForm({ ...form, username: e.target.value })}
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-medium">Password</label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              className="cdrd-control"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
            />
          </div>

          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

          <button disabled={busy} className="w-full cdrd-button cdrd-button--accent">
            {busy ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </main>
    </div>
  );
}
