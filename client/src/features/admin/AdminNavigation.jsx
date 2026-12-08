import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';

export default function AdminNavigation() {
  const { user } = useAuth();
  const links = [
    ['Users', '/admin', 'admin:users'],
    ['Roles & Permissions', '/admin/roles', 'admin:roles'],
    ['Wings & Categories', '/admin/organization', 'admin:organization'],
    ['Publication Settings', '/admin/publication-access', 'admin:access'],
    ['Publication Data Visibility', '/admin/publication-data-visibility', 'admin:access'],
    ['Activity History', '/admin/activity', 'audit:view'],
    ['Portal Settings', '/admin/settings', 'admin:settings'],
  ];

  return (
    <nav aria-label="Administration sections" className="mb-5 flex flex-wrap gap-1.5 border-b border-cdrd-line pb-2">
      {links.filter(([, , permission]) => user.permissions.includes(permission)).map(([label, path]) => (
        <NavLink key={path} to={path} end className={({ isActive }) =>
          `rounded-lg px-3 py-2 text-sm font-semibold text-cdrd-navy focus-visible:outline-2 focus-visible:outline-cdrd-blue ${isActive ? 'bg-cdrd-selected' : 'hover:bg-white'}`}>
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
