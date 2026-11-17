import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';
import cdrdLogo from '../assets/cdrd-logo.png';
import authBg from '../assets/background.jfif'; 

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
    <div className="relative min-h-screen w-full font-sans flex flex-col overflow-hidden">
      
      {/* 1. BACKGROUND IMAGE WITH LIGHT BLUR */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-105 blur-[2px]"
        style={{ backgroundImage: `url(${authBg})` }}
      />

      {/* 2. DARK OVERLAY */}
      <div className="absolute inset-0 bg-black/40" />

      {/* Top institutional bar */}
      <div className="relative z-10 bg-cdrd-navy/80 backdrop-blur-md px-6 py-3 text-xs tracking-wide text-white border-b border-white/10 flex items-center justify-between">
        <span>CENTRE FOR DEFENCE RESEARCH AND DEVELOPMENT</span>
        <span className="hidden sm:inline text-cdrd-blue">Ministry of Defence</span>
      </div>
      <div className="relative z-10 h-1 bg-cdrd-orange" />

      {/* Main Content Area */}
      <main className="relative z-10 flex flex-1 items-center justify-between px-6 py-12 lg:px-20 max-w-7xl mx-auto w-full">
        
        {/* LEFT Side — Big Catchy Text (Hidden on smaller screens) */}
        <div className="hidden lg:flex flex-col max-w-xl text-white">
          <p className="text-sm font-semibold tracking-widest text-cdrd-orange uppercase mb-4">
            Secure Knowledge Repository
          </p>
          <h1 className="text-5xl font-bold leading-tight tracking-tight drop-shadow-lg">
            Every research, <br />
            publication, and <br />
            assessment. In one place.
          </h1>
          <p className="mt-6 text-lg text-white/80 max-w-md drop-shadow-md">
            Access classified materials securely through the CDRD internal portal.
          </p>
        </div>

        {/* RIGHT Side — Glassmorphism Login Card */}
        <div className="w-full max-w-md mx-auto lg:mx-0">
          <div className="bg-[#0a1c34]/60 backdrop-blur-xl border border-white/20 rounded-2xl p-8 shadow-2xl">
            
            {/* Logo & Brand inside the card */}
            <div className="flex flex-col items-center mb-8">
              <img
                src={cdrdLogo}
                alt="CDRD emblem"
                className="h-24 w-24 object-contain drop-shadow-xl mb-2"
              />
              <h2 className="text-2xl font-bold text-white tracking-tight">CDRD Knowledge Hub</h2>
              <p className="text-sm text-white/60 mt-1">Internal Personnel Sign In</p>
            </div>

            <form onSubmit={submit} className="space-y-5">
              <div>
                <label htmlFor="username" className="mb-1.5 block text-sm font-medium text-white/90">
                  Username
                </label>
                <input
                  id="username"
                  required
                  autoComplete="username"
                  className="w-full rounded-lg bg-white/10 border border-white/20 px-4 py-2.5 text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-cdrd-blue focus:border-transparent transition-all"
                  placeholder="Enter your username"
                  value={form.username}
                  onChange={e => setForm({ ...form, username: e.target.value })}
                />
              </div>

              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-white/90">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="w-full rounded-lg bg-white/10 border border-white/20 px-4 py-2.5 text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-cdrd-blue focus:border-transparent transition-all"
                  placeholder="••••••••"
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                />
              </div>

              {error && (
                <p role="alert" className="rounded-md bg-red-500/20 border border-red-500/50 px-3 py-2 text-sm text-red-200">
                  {error}
                </p>
              )}

              <button
                disabled={busy}
                className="w-full rounded-lg bg-cdrd-orange text-cdrd-text font-bold py-3 mt-2 hover:brightness-95 focus:outline-none focus:ring-2 focus:ring-cdrd-orange focus:ring-offset-2 focus:ring-offset-cdrd-navy transition-all disabled:opacity-70 flex justify-center items-center gap-2"
              >
                {busy ? 'Signing in...' : (
                  <>
                    Sign In
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 text-center">
              <p className="text-xs text-white/50">
                Unauthorised access is prohibited and audited.
              </p>
            </div>
          </div>
        </div>

      </main>
    </div>
  );
}