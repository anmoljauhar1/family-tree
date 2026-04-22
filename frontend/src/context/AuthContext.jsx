import { createContext, useState, useContext, useEffect } from 'react';
import { login as apiLogin, register as apiRegister, fetchCurrentUser } from '../services/api';
import axios from 'axios';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refreshToken = async () => {
    const refresh = localStorage.getItem('refresh_token');
    if (!refresh) {
      logout();
      throw new Error('No refresh token');
    }
    try {
      const res = await axios.post('http://localhost:8000/api/token/refresh/', { refresh });
      localStorage.setItem('access_token', res.data.access);
      return res.data.access;
    } catch (err) {
      logout();
      throw err;
    }
  };

  // Setup axios interceptor for token refresh
  useEffect(() => {
    const interceptor = axios.interceptors.response.use(
      response => response,
      async error => {
        const originalRequest = error.config;
        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;
          try {
            await refreshToken();
            originalRequest.headers.Authorization = `Bearer ${localStorage.getItem('access_token')}`;
            return axios(originalRequest);
          } catch (refreshError) {
            return Promise.reject(refreshError);
          }
        }
        return Promise.reject(error);
      }
    );
    return () => axios.interceptors.response.eject(interceptor);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (token) {
      fetchCurrentUser()
        .then((res) => {
          setUser(res.data);
          setError(null);
        })
        .catch((err) => {
          console.error('Failed to fetch user:', err);
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          setUser(null);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const register = async (credentials) => {
    try {
      setError(null);
      await apiRegister(credentials);
      // Registration successful, now login
      const loginRes = await apiLogin({ username: credentials.username, password: credentials.password });
      localStorage.setItem('access_token', loginRes.data.access);
      localStorage.setItem('refresh_token', loginRes.data.refresh);
      const userRes = await fetchCurrentUser();
      setUser(userRes.data);
      return true;
    } catch (err) {
      const errorMsg = err.response?.data?.detail || err.message || 'Registration failed';
      setError(errorMsg);
      throw err;
    }
  };

  const login = async (credentials) => {
    try {
      setError(null);
      const res = await apiLogin(credentials);
      localStorage.setItem('access_token', res.data.access);
      localStorage.setItem('refresh_token', res.data.refresh);
      const userRes = await fetchCurrentUser();
      setUser(userRes.data);
      return true;
    } catch (err) {
      const errorMsg = err.response?.data?.detail || err.message || 'Login failed';
      setError(errorMsg);
      throw err;
    }
  };

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    setUser(null);
    setError(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout, loading, error }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};