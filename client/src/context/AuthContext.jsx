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

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}


