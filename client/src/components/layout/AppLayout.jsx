import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, matchPath } from 'react-router-dom';
import {
  House, Library, Files, ClipboardCheck, Send, Shield, CircleHelp,
  LogOut, Menu, X, PanelLeftClose, PanelLeftOpen, UserRound, ArrowLeft
} from 'lucide-react';
import { useAuth } from '../../context/useAuth.js';
import sidebarLogo from '../../assets/sidebar-logo.png';

const links = [
  ['Home', '/dashboard', null, House],
  ['Knowledge Library', '/library', 'publication:read', Library],
  ['My Publications', '/my-publications', 'publication:create', Files],
  ['Assess Submissions', '/assessments', 'publication:assess', ClipboardCheck],
  ['Release Publications', '/releases', 'publication:publish', Send],
  ['Administration', '/admin', 'admin:users', Shield],
  ['Help', '/help', null, CircleHelp]
];

const sidebarFocus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cdrd-blue';

function Navigation({ permissions, collapsed = false, onNavigate }) {
  return (
    <nav aria-label="Main navigation" className="space-y-1">
      {links.filter(([, , permission]) =>
        !permission || permissions.includes(permission)
      ).map(([label, path, , Icon]) => (
        <NavLink
          key={path}
          to={path}
          onClick={onNavigate}
          title={collapsed ? label : undefined}
          className={({ isActive }) =>
            `flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${sidebarFocus} ${
              collapsed ? 'justify-center' : ''
            } ${isActive ? 'bg-cdrd-selected font-semibold text-cdrd-navy' : 'text-cdrd-secondary-text hover:bg-cdrd-background'}`
          }
        >
          <Icon aria-hidden="true" size={19} className="shrink-0" />
          <span className={collapsed ? 'sr-only' : ''}>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

function SidebarLogout({ logout, collapsed = false }) {
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');

  async function signOut() {
    setSigningOut(true);
    setError('');
    try {
      await logout();
    } catch {
      setError('Unable to log out. Try again.');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="mt-auto border-t border-cdrd-line pt-3">
      <button
        type="button"
        title={collapsed ? 'Logout' : undefined}
        disabled={signingOut}
        onClick={signOut}
        className={`flex min-h-11 w-full items-center gap-3 rounded-lg bg-cdrd-navy/80 px-3 py-2.5 text-sm font-semibold text-white hover:bg-[#143f7c] disabled:opacity-55 ${sidebarFocus} ${collapsed ? 'justify-center' : ''}`}
      >
        <LogOut aria-hidden="true" size={19} className="shrink-0" />
        <span className={collapsed ? 'sr-only' : ''}>{signingOut ? 'Logging out…' : 'Logout'}</span>
      </button>
      {error && (
        <p role="alert" className={`mt-2 text-xs text-red-700 ${collapsed ? 'break-words' : ''}`}>
          {error}
        </p>
      )}
    </div>
  );
}

function Brand({ collapsed = false }) {
  return (
    <NavLink to="/dashboard" className={`flex min-w-0 items-center gap-3 rounded ${sidebarFocus} ${collapsed ? 'justify-center' : ''}`}>
      <span className={collapsed ? 'sr-only' : 'text-cdrd-navy text-sm font-extrabold tracking-wide'}>CDRD Knowledge Hub</span>   
    </NavLink>
  );
}

// Remember the sidebar preference on this browser.
function readCollapsed() {
  try {
    return localStorage.getItem('cdrd-sidebar-collapsed') === 'true';
  } catch {
    return false;
  }
}

function MobileMenu({ user, logout }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="lg:hidden">
      <div className="flex items-center justify-between gap-3 border-b border-cdrd-line bg-white px-4 py-3 text-cdrd-navy">
        <Brand />
        <button
          type="button"
          aria-expanded={open}
          aria-controls="mobile-portal-navigation"
          onClick={() => setOpen(current => !current)}
          className={`flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-2 text-sm font-semibold hover:bg-cdrd-background ${sidebarFocus}`}
        >
          {open ? <X aria-hidden="true" size={18} /> : <Menu aria-hidden="true" size={18} />}
          {open ? 'Close menu' : 'Menu'}
        </button>
      </div>
      <div id="mobile-portal-navigation" hidden={!open} className="space-y-3 border-b border-cdrd-line bg-white px-4 py-3 text-cdrd-navy">
        <Navigation permissions={user.permissions ?? []} onNavigate={() => setOpen(false)} />
        <SidebarLogout logout={logout} />
      </div>
    </div>
  );
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  // These pages already provide a return link to their parent screen.
  const hasReturnLink = [
    '/assessments/:id',
    '/library/:id',
    '/publications/new',
    '/publications/:id/edit',
    '/publications/:id/history',
    '/admin/users/new',
    '/admin/users/:id/edit'
  ].some(path => matchPath({ path, end: true }, location.pathname));

  function goBack() {
    // Router history starts at zero when the portal is opened directly.
    if (window.history.state?.idx > 0) {
      navigate(-1);
    } else {
      navigate('/dashboard', { replace: true });
    }
  }

  function toggleSidebar() {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem('cdrd-sidebar-collapsed', String(next));
    } catch {
      // The current view still works if browser storage is unavailable.
    }
  }

  const toggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <div className="flex min-h-dvh bg-cdrd-background">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-30 focus:rounded focus:bg-white focus:p-2">
        Skip to content
      </a>

      <aside
        className={`cdrd-desktop-sidebar shrink-0 flex-col gap-5 overflow-y-auto border-r border-cdrd-line bg-white px-3 py-4 text-cdrd-navy lg:sticky lg:top-0 lg:h-dvh ${collapsed ? 'w-18' : 'w-60'}`}
      >
        <div className={`flex gap-2 ${collapsed ? 'flex-col items-center' : 'items-center justify-between'}`}>
          <Brand collapsed={collapsed} />
          <button
            type="button"
            aria-label={toggleLabel}
            title={toggleLabel}
            onClick={toggleSidebar}
            className={`grid size-8 shrink-0 place-items-center rounded-lg text-cdrd-navy hover:bg-cdrd-background ${sidebarFocus}`}
          >
            <ToggleIcon aria-hidden="true" size={18} />
          </button>
        </div>
        <Navigation permissions={user.permissions ?? []} collapsed={collapsed} />
        <SidebarLogout logout={logout} collapsed={collapsed} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileMenu key={location.pathname} user={user} logout={logout} />
        <header className="bg-[linear-gradient(150deg,rgba(255,153,71,0.9),rgba(255,102,1,0.85))]">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3 sm:gap-4">              
              <NavLink to="/dashboard" className={`flex min-w-0 items-center gap-3 rounded ${sidebarFocus} ${collapsed ? 'justify-center' : ''}`}>
              <img src={sidebarLogo} alt="CDRD emblem" width={64} height={64}
                className="size-12 shrink-0 object-contain sm:size-16" />
              <p className="text-xs font-semibold tracking-wide text-black sm:text-sm">
                CENTRE FOR DEFENCE RESEARCH AND DEVELOPMENT
              </p>
              </NavLink>
            </div>
            <NavLink to="/profile" aria-label={`Profile for ${user.name}`}
              className={`flex max-w-[42%] shrink-0 items-center gap-3 rounded-full text-cdrd-navy ${sidebarFocus}`}>
              <span className="hidden min-w-0 truncate text-sm font-semibold sm:block">
                {user.username || user.name}
              </span>
              <span className="grid size-11 shrink-0 place-items-center rounded-full border border-cdrd-navy/25 bg-white/20 transition-colors hover:bg-white/40">
                <UserRound aria-hidden="true" size={22} strokeWidth={1.7} />
              </span>
            </NavLink>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 pt-6 pb-12 sm:px-6 lg:pt-8">
          {location.pathname !== '/dashboard' && !hasReturnLink && (
            <button type="button" onClick={goBack}
              className={`mb-5 inline-flex min-h-10 items-center gap-2 rounded-lg border border-cdrd-line bg-white px-3 py-2 text-sm font-semibold text-cdrd-navy transition-colors hover:bg-cdrd-selected ${sidebarFocus}`}>
              <ArrowLeft aria-hidden="true" size={17} />
              Back
            </button>
          )}
          <Outlet />
        </main>

        <footer className="border-t border-cdrd-line bg-white text-xs text-cdrd-secondary-text">
          <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 px-4 py-3 sm:px-6">
            <span>CDRD · Publication Management &amp; Knowledge Sharing</span>
            <span>Internal use</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
