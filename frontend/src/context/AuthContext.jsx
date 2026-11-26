import { useEffect, useRef, useState } from 'react';
import { AuthContext } from './useAuth';
import {
  clearSession, fetchCurrentUser, getSessionId, login as apiLogin,
  register as apiRegister, SESSION_STORAGE_KEY, startSession, updateCurrentUser
} from '../services/api';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getSessionId()));
  const sessionId = useRef(getSessionId());

  useEffect(() => {
    let controller;
    const restoreUser = id => {
      controller?.abort();
      if (!id) return;
      controller = new AbortController();
      const { signal } = controller;
      fetchCurrentUser({ signal })
        .then(({ data }) => { if (!signal.aborted && id === getSessionId()) setUser(data); })
        .catch(() => { if (!signal.aborted && id === getSessionId()) setUser(null); })
        .finally(() => { if (!signal.aborted && id === getSessionId()) setLoading(false); });
    };
    const expire = () => {
      controller?.abort();
      sessionId.current = undefined;
      setUser(null);
      setLoading(false);
    };
    const syncSession = event => {
      if (event.storageArea !== localStorage ||
          ![null, SESSION_STORAGE_KEY, 'refresh_token'].includes(event.key)) return;
      const id = getSessionId();
      if (id === sessionId.current) return;
      sessionId.current = id;
      setUser(null);
      setLoading(Boolean(id));
      restoreUser(id);
    };

    window.addEventListener('family-tree-session-expired', expire);
    window.addEventListener('storage', syncSession);
    restoreUser(sessionId.current);

    return () => {
      controller?.abort();
      window.removeEventListener('family-tree-session-expired', expire);
      window.removeEventListener('storage', syncSession);
    };
  }, []);

  const login = async credentials => {
    const { data } = await apiLogin(credentials);
    const id = startSession(data);
    sessionId.current = id;
    try {
      const response = await fetchCurrentUser();
      setUser(response.data);
    } catch (error) {
      if (getSessionId() === id) {
        clearSession();
        sessionId.current = undefined;
        setUser(null);
      }
      throw error;
    } finally {
      if (sessionId.current === id || !sessionId.current) setLoading(false);
    }
  };

  const register = async credentials => {
    await apiRegister(credentials);
    await login({ username: credentials.username, password: credentials.password });
  };

  const logout = () => {
    clearSession();
    sessionId.current = undefined;
    setUser(null);
    setLoading(false);
  };

  const updateUser = async fields => {
    const { data } = await updateCurrentUser(fields);
    setUser(data);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout, loading, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}
