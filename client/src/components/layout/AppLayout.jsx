import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/useAuth.js';

const links = [
  ['Home', '/dashboard', null],
  ['Knowledge Library', '/library', 'publication:read'],
  ['My Publications', '/my-publications', 'publication:create'],
  ['Assess Submissions', '/assessments', 'publication:assess'],
  ['Release Publications', '/releases', 'publication:publish'],
  ['Administration', '/admin', 'admin:users'],
  ['Help', '/help', null]
];

function AccountMenu({ user, logout }) {
  const menu = useRef(null);
  const trigger = useRef(null);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const closeOutside = event => {
      if (!menu.current?.contains(event.target)) menu.current?.removeAttribute('open');
    };
    const closeOnEscape = event => {
      if (event.key !== 'Escape' || !menu.current?.open) return;
      menu.current.open = false;
      trigger.current?.focus();
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);

    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  async function signOut() {
    setSigningOut(true);
    setError('');
    try {
      await logout();
    } catch {
      setError('Unable to log out. Please try again.');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <details ref={menu} className="relative min-w-0 justify-self-end">
      <summary
        ref={trigger}
        className="cdrd-button cdrd-button--secondary flex max-w-[44vw] cursor-pointer list-none gap-2 text-left text-sm sm:max-w-52 [&::-webkit-details-marker]:hidden"
      >
        <span className="min-w-0">
          <span className="block truncate">{user.name}</span>
          {user.designation?.name && (
            <span className="block truncate text-xs font-normal text-cdrd-secondary-text">
              {user.designation.name}
            </span>
          )}
        </span>
        <span aria-hidden="true" className="shrink-0">▾</span>
      </summary>
      <div className="absolute top-full right-0 z-20 mt-2 w-56 max-w-[calc(100vw-2rem)] rounded-xl border border-cdrd-line bg-white p-2 shadow-lg">
        <NavLink
          to="/profile"
          className="block rounded-lg px-3 py-2 text-sm font-semibold text-cdrd-navy hover:bg-cdrd-selected focus-visible:outline-2 focus-visible:outline-cdrd-blue"
        >
          Profile
        </NavLink>
        <button
          type="button"
          disabled={signingOut}
          onClick={signOut}
          className="mt-1 block w-full rounded-lg border-t border-cdrd-line px-3 py-2 text-left text-sm font-semibold text-cdrd-navy hover:bg-cdrd-selected focus-visible:outline-2 focus-visible:outline-cdrd-blue disabled:opacity-55"
        >
          {signingOut ? 'Logging out…' : 'Logout'}
        </button>
        {error && <p role="alert" className="px-3 py-2 text-sm text-red-700">{error}</p>}
      </div>
    </details>
  );
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();

  return (
    <div className="flex min-h-screen flex-col bg-cdrd-background">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-30 focus:rounded focus:bg-white focus:p-2">
        Skip to content
      </a>
      <div className="border-b-4 border-cdrd-orange bg-cdrd-navy text-xs tracking-wider text-blue-50">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-5">
          <span>CENTRE FOR DEFENCE RESEARCH AND DEVELOPMENT</span>
          <span>INTERNAL RESEARCH PORTAL</span>
        </div>
      </div>

      <header className="border-b border-cdrd-line bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 px-4 py-4 sm:px-5 xl:grid-cols-[auto_minmax(0,1fr)_auto]">
          <NavLink to="/dashboard" className="flex min-w-0 items-center gap-3 rounded text-cdrd-navy focus-visible:outline-2 focus-visible:outline-cdrd-blue">
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-lg border-b-4 border-cdrd-orange bg-cdrd-navy text-xl font-extrabold text-white">
              C
            </span>
            <span className="min-w-0">
              <span className="block text-sm leading-tight font-extrabold tracking-wide">CDRD KNOWLEDGE HUB</span>
              <span className="mt-1 block text-[0.65rem] font-semibold tracking-wide text-cdrd-secondary-text">
                INTERNAL RESEARCH PUBLICATIONS
              </span>
            </span>
          </NavLink>

          <nav aria-label="Main navigation" className="col-span-2 row-start-2 flex flex-wrap items-center gap-1 xl:col-span-1 xl:col-start-2 xl:row-start-1 xl:justify-center">
            {links.filter(([, , permission]) =>
              !permission || user.permissions?.includes(permission)
            ).map(([label, path]) => (
              <NavLink
                key={path}
                to={path}
                className={({ isActive }) =>
                  `rounded-lg px-2.5 py-2 text-sm font-semibold text-cdrd-navy focus-visible:outline-2 focus-visible:outline-cdrd-blue ${
                    isActive ? 'bg-cdrd-selected' : 'hover:bg-cdrd-background'
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>

          <AccountMenu key={location.pathname} user={user} logout={logout} />
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 pt-8 pb-16 sm:px-5">
        <Outlet />
      </main>

      <footer className="bg-cdrd-navy text-xs text-blue-50">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 px-4 py-3 sm:px-5">
          <span>CDRD · Publication Management &amp; Knowledge Sharing</span>
          <span>Internal use</span>
        </div>
      </footer>
    </div>
  );
}
