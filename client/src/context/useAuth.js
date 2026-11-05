import { useContext } from 'react';
import { AuthContext } from './auth-state.js';

export const useAuth = () => useContext(AuthContext);
