import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, matchPath } from 'react-router-dom';
import {
  House, Library, Files, ClipboardCheck, Send, Shield, CircleHelp,
  LogOut, Menu, X, PanelLeftClose, PanelLeftOpen, UserRound, ArrowLeft, Star
} from 'lucide-react';
import { useAuth } from '../../context/useAuth.js';
import sidebarLogo from '../../assets/sidebar-logo.png';

const links = [
  ['Dashboard', '/dashboard', null, House],
  ['Knowledge Library', '/library', 'publication:read', Library],
  ['My Publications', '/my-publications', 'publication:create', Files],
  ['Assess Submissions', '/assessments', 'publication:assess', ClipboardCheck],
  ['Release Publications', '/releases', 'publication:publish', Send],
  ['Administration', '/admin', 'admin:users', Shield],
  ['Help', '/help', null, CircleHelp]
];

const sidebarFocus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cdrd-navy';

/* ------------------------------------------------------------------ */
/* Glassmorphic Navigation                                             */
/* ------------------------------------------------------------------ */
function Navigation({ permissions, collapsed = false, onNavigate, isMobile = false }) {
  return (
    <nav aria-label="Main navigation" className="flex w-full flex-col gap-1.5">
      {links
        .filter(([, , permission]) => !permission || permissions.includes(permission))
        .map(([label, path, , Icon]) => (
          <NavLink
            key={path}
            to={path}
            onClick={onNavigate}
            title={collapsed && !isMobile ? label : undefined}
            className={({ isActive }) =>
              `group relative flex min-h-[3rem] items-center gap-3 rounded-2xl px-2 py-2 text-sm font-bold transition-all duration-300 ${sidebarFocus} ${collapsed && !isMobile ? 'justify-center' : ''
              } ${isActive
                ? 'bg-white text-cdrd-navy shadow-md'
                : 'text-cdrd-navy hover:bg-white/40'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-full transition-all duration-300 ${isActive
                      ? 'bg-cdrd-blue/20 text-cdrd-blue'
                      : 'bg-transparent text-cdrd-navy group-hover:bg-white/50'
                    }`}
                >
                  <Icon aria-hidden="true" size={18} strokeWidth={isActive ? 2.5 : 2} />
                </span>
                <span className={`${collapsed && !isMobile ? 'sr-only' : 'truncate'}`}>
                  {label}
                </span>
              </>
            )}
          </NavLink>
        ))}
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* Glassmorphic Logout (Orange Theme)                                  */
/* ------------------------------------------------------------------ */
function SidebarLogout({ logout, collapsed = false, isMobile = false }) {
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
    <div className="mt-auto w-full pt-4">
      <button
        type="button"
        title={collapsed && !isMobile ? 'Logout' : undefined}
        disabled={signingOut}
        onClick={signOut}
        className={`group flex min-h-[3rem] w-full items-center gap-3 rounded-2xl bg-cdrd-orange/10 px-2 py-2 text-sm font-bold text-cdrd-orange transition-all duration-300 hover:bg-cdrd-orange hover:text-white hover:shadow-md disabled:opacity-55 ${sidebarFocus} ${collapsed && !isMobile ? 'justify-center' : ''
          }`}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-cdrd-orange/20 text-cdrd-orange transition-all duration-300 group-hover:bg-white/20 group-hover:text-white">
          <LogOut aria-hidden="true" size={18} strokeWidth={2} />
        </span>
        <span className={`${collapsed && !isMobile ? 'sr-only' : 'truncate'}`}>
          {signingOut ? 'Logging out…' : 'Logout'}
        </span>
      </button>
      {error && (
        <p role="alert" className={`mt-2 text-xs text-red-700 font-semibold ${collapsed && !isMobile ? 'break-words' : ''}`}>
          {error}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Persistence                                                         */
/* ------------------------------------------------------------------ */
function readCollapsed() {
  try {
    return localStorage.getItem('cdrd-sidebar-collapsed') === 'true';
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Mobile Menu (Glassmorphic Drawer)                                   */
/* ------------------------------------------------------------------ */
function MobileMenu({ user, logout }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="shrink-0 lg:hidden">
      <div className="flex items-center justify-between gap-3 border-b border-white/20 bg-white/30 px-4 py-3 text-cdrd-navy backdrop-blur-md">
        <span className="text-sm font-extrabold tracking-wide text-cdrd-navy drop-shadow-sm">
          CDRD Knowledge Hub
        </span>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="mobile-portal-navigation"
          onClick={() => setOpen(current => !current)}
          className={`flex min-h-10 shrink-0 items-center gap-2 rounded-2xl px-3 text-sm font-bold text-cdrd-navy transition-colors hover:bg-white/40 ${sidebarFocus}`}
        >
          {open ? <X aria-hidden="true" size={18} /> : <Menu aria-hidden="true" size={18} />}
          {open ? 'Close' : 'Menu'}
        </button>
      </div>

      <div
        id="mobile-portal-navigation"
        hidden={!open}
        className="flex max-h-[70dvh] flex-col gap-4 overflow-y-auto border-b border-white/20 bg-white/40 px-4 py-5 shadow-2xl backdrop-blur-xl"
      >
        <Navigation permissions={user.permissions ?? []} onNavigate={() => setOpen(false)} isMobile />
        <SidebarLogout logout={logout} isMobile />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */
export default function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(readCollapsed);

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
      // ignore storage errors
    }
  }

  const toggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <div className="relative flex h-dvh overflow-hidden bg-cdrd-background">
      {/* Background Gradient Blobs - keeping them subtle so the glass reads well */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div className="absolute -left-[10%] -top-[10%] h-[40rem] w-[40rem] rounded-full bg-gradient-to-br from-cdrd-navy/20 to-cdrd-blue/20 blur-3xl" />
        <div className="absolute -right-[10%] top-[20%] h-[50rem] w-[50rem] rounded-full bg-gradient-to-br from-cdrd-orange/20 to-red-500/20 blur-3xl" />
      </div>

      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">
        Skip to content
      </a>

      {/* ---------------------- DESKTOP GLASS SIDEBAR (STATIC) ---------------------- */}
      <aside
        className={`cdrd-desktop-sidebar relative z-10 my-4 ml-4 flex shrink-0 flex-col overflow-y-auto rounded-[2rem] border border-white/50 bg-white/30 shadow-xl backdrop-blur-2xl transition-all duration-300 ease-in-out lg:h-[calc(100dvh-2rem)] ${collapsed ? 'w-[5.5rem] px-3 py-5' : 'w-[17rem] px-4 py-5'
          }`}
      >
        <div className="flex w-full flex-col gap-6">
          {/* Top Row: Brand / Toggle */}
          <div className={`flex items-center gap-2 ${collapsed ? 'flex-col justify-center' : 'justify-between'}`}>
            {!collapsed && (
              <span className="flex items-center gap-2 pl-2 text-sm font-extrabold tracking-wide text-cdrd-navy drop-shadow-sm">
                <div className="grid size-6 place-items-center rounded-full bg-cdrd-blue text-[10px] font-bold text-white shadow-sm">C</div>
                CDRD Knowledge Hub
              </span>
            )}
            <button
              type="button"
              aria-label={toggleLabel}
              title={toggleLabel}
              onClick={toggleSidebar}
              className={`grid size-9 shrink-0 place-items-center rounded-full bg-white/50 text-cdrd-navy shadow-sm backdrop-blur-sm transition-all duration-200 hover:bg-white/80 ${sidebarFocus}`}
            >
              <ToggleIcon aria-hidden="true" size={18} />
            </button>
          </div>

          {/* Navigation directly follows the brand */}
          <Navigation permissions={user.permissions ?? []} collapsed={collapsed} />

          <SidebarLogout logout={logout} collapsed={collapsed} />
        </div>
      </aside>

      {/* ---------------------- MAIN COLUMN (only <main> scrolls) ---------------------- */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden">
        <MobileMenu key={location.pathname} user={user} logout={logout} />

        {/* Top Header - STATIC (no sticky needed, column doesn't scroll) */}
        <header className="z-20 shrink-0 border-b border-white/30 bg-gradient-to-r from-cdrd-orange/90 to-orange-500/90 shadow-sm backdrop-blur-xl">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-8">
            <div className="flex min-w-0 items-center gap-3 sm:gap-4">
              <NavLink
                to="/dashboard"
                className={`flex min-w-0 items-center gap-3 rounded-2xl transition-opacity hover:opacity-90 ${sidebarFocus}`}
              >
                <img
                  src={sidebarLogo}
                  alt="CDRD emblem"
                  width={64}
                  height={64}
                  className="size-12 shrink-0 object-contain drop-shadow-md sm:size-14"
                />
                <p className="hidden text-sm font-bold tracking-wide text-white drop-shadow-md sm:block">
                  CENTRE FOR DEFENCE RESEARCH AND DEVELOPMENT
                </p>
              </NavLink>
            </div>

            {/* Floating Profile Card (Right side) */}
            <NavLink
              to="/profile"
              aria-label={`Profile for ${user.name}`}
              className={`group flex max-w-[42%] shrink-0 items-center gap-4 rounded-3xl border border-white/30 bg-white/20 py-2 pl-2 pr-4 text-white shadow-lg backdrop-blur-md transition-all duration-300 hover:bg-white/30 ${sidebarFocus}`}
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/30 text-white shadow-inner transition-transform group-hover:scale-105">
                <UserRound aria-hidden="true" size={20} strokeWidth={2} />
              </span>
              <div className="hidden min-w-0 flex-col sm:flex">
                <span className="truncate text-sm font-bold leading-tight drop-shadow-sm">
                  {user.username || user.name}
                </span>
              </div>
            </NavLink>
          </div>
        </header>

        {/* Main Content Area - THE ONLY SCROLLING REGION */}
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full min-w-0 max-w-7xl flex-1 overflow-y-auto px-4 pb-12 pt-6 sm:px-8 lg:pt-8"
        >
          {location.pathname !== '/dashboard' && !hasReturnLink && (
            <button
              type="button"
              onClick={goBack}
              className={`mb-5 inline-flex min-h-10 items-center gap-2 rounded-2xl border border-white/50 bg-white/40 px-4 py-2 text-sm font-bold text-cdrd-navy shadow-sm backdrop-blur-md transition-all duration-200 hover:bg-white/60 hover:shadow-md ${sidebarFocus}`}
            >
              <ArrowLeft aria-hidden="true" size={17} />
              Back
            </button>
          )}
          <Outlet />
        </main>

        {/* Footer - STATIC */}
        <footer className="shrink-0 border-t border-white/30 bg-white/40 text-xs font-semibold text-cdrd-navy/70 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 px-4 py-4 sm:px-8">
            <span>CDRD · Publication Management &amp; Knowledge Sharing</span>
            <span>Internal use</span>
          </div>
        </footer>
      </div>
    </div>
  );
}