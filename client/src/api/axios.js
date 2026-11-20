import axios from 'axios';

// Send the session cookie with API calls when the client and server use different origins.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  withCredentials: true,
});

export default api;