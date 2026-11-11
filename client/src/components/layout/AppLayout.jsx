import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/useAuth.js';

export default function AppLayout() {
  const { user, logout } = useAuth();

  const links = [
    ['Home', '/dashboard', null],
    ['Knowledge Library', '/library', 'publication:read'],
    ['My Publications', '/my-publications', 'publication:create'],
    ['Assess Submissions', '/assessments', 'publication:assess'],
    ['Administration', '/admin', 'admin:users'],
    ['Release Publications', '/releases', 'publication:publish'],
  ];

  return (
    <div className="flex min-h-screen flex-col bg-cdrd-background">
      <div className="bg-cdrd-navy px-8 py-2 text-xs text-white">
        CENTRE FOR DEFENCE RESEARCH AND DEVELOPMENT
      </div>
      <div className="h-1 bg-cdrd-orange" />

      <header className="flex flex-wrap items-center justify-between gap-6 border-b bg-white px-8 py-5">
        <div>
          <h1 className="text-xl font-bold text-cdrd-navy">CDRD KNOWLEDGE HUB</h1>
          <p className="text-xs text-cdrd-muted">INTERNAL RESEARCH PUBLICATIONS</p>
        </div>

        <nav className="flex flex-wrap gap-2">
          {links.filter(([, , permission]) =>
            !permission || user.permissions?.includes(permission)
          ).map(([label, path]) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) =>
                `rounded-lg px-4 py-2 text-sm font-semibold ${
                  isActive ? 'bg-blue-50 text-cdrd-navy' : 'text-slate-600 hover:bg-slate-100'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="text-right">
          <p className="text-sm font-semibold text-cdrd-navy">{user.name}</p>
          <p className="text-xs text-cdrd-muted">{user.designation?.name}</p>
          <button onClick={logout} className="text-xs font-semibold text-cdrd-orange">
            Logout
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-10">
        <Outlet />
      </main>

      <footer className="bg-cdrd-navy px-8 py-5 text-xs text-white">
        CDRD · Internal Publication Management & Knowledge Sharing
      </footer>
    </div>
  );
}
