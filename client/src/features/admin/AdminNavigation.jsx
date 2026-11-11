import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';

export default function AdminNavigation() {
  const { user } = useAuth();
  const links = [
  ['Users', '/admin', 'admin:users'],
  ['Wings & Categories', '/admin/organization', 'admin:organization'],
  ['Activity History', '/admin/activity', 'audit:view'],
  ['Publication Access', '/admin/publication-access', 'admin:access'],
  ['Portal Settings', '/admin/settings', 'admin:settings'],
  ['Roles & Permissions', '/admin/roles', 'admin:roles'],
];

  return (
    <nav aria-label="Administration sections" className="mb-6 flex flex-wrap gap-3">
      {links.filter(([, , permission]) => user.permissions.includes(permission)).map(([label, path]) => (
        <NavLink key={path} to={path} end className={({ isActive }) =>
          `rounded-lg border px-4 py-2 font-semibold ${isActive ? 'bg-cdrd-navy text-white' : 'bg-white text-cdrd-navy'}`}>
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
