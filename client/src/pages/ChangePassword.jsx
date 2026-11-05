import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/useAuth.js';

export default function ChangePassword() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '' });
  const [error, setError] = useState('');

  if (!user) return null;

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/change-password', form);
      await logout();
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Password change failed');
    }
  };

  return (
    <main className="mx-auto mt-24 max-w-md rounded-xl bg-white p-8 shadow">
      <h1 className="text-2xl font-bold text-cdrd-navy">Change Password</h1>
      <p className="my-4 text-sm">Please update your password to continue.</p>

      <form onSubmit={submit} className="space-y-4">
        <input
          type="password"
          placeholder="Current password"
          aria-label="Current password"
          autoComplete="current-password"
          required
          className="w-full rounded-lg border p-3"
          onChange={e => setForm({ ...form, currentPassword: e.target.value })}
        />

        <input
          type="password"
          placeholder="New password (minimum 12 characters)"
          aria-label="New password"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          required
          className="w-full rounded-lg border p-3"
          onChange={e => setForm({ ...form, newPassword: e.target.value })}
        />

        {error && <p role="alert" className="text-red-600">{error}</p>}

        <button className="w-full rounded-lg bg-cdrd-orange p-3 text-white">
          Update Password
        </button>
      </form>
    </main>
  );
}
