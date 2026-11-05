import { useAuth } from '../context/useAuth.js';

export function usePermissions() {
  const { user } = useAuth();
  return (permission) => user?.permissions?.includes(permission) ?? false;
}
