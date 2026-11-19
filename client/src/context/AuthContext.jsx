import { useEffect, useState } from 'react';
import api from '../api/axios';
import { AuthContext } from './auth-state.js';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const { data } = await api.get('/auth/me');
    setUser(data);
    return data;
  };

  useEffect(() => {
    let active = true;
    const interceptor = api.interceptors.response.use(undefined, error => {
      if (error.response?.status === 401 && error.config?.url !== '/auth/login') {
        setUser(null);
      }
      return Promise.reject(error);
    });

    // Restore the session from the server before checking protected routes.
    api.get('/auth/me')
      .then(({ data }) => {
        if (active) setUser(data);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      api.interceptors.response.eject(interceptor);
    };
  }, []);

  const login = async (username, password) => {
    await api.post('/auth/login', { username, password });
    return refreshUser();
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
      setUser(null);
    } catch {
      // Keep the user signed in if server logout fails.
      throw new Error('Logout failed. Please try again.');
    }
  };

  // Clear local auth after the server ends the old session.
  const changePassword = async credentials => {
    await api.post('/auth/change-password', credentials);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, changePassword, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}


