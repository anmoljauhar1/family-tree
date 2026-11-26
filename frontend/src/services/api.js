import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';
const clientOptions = { baseURL, timeout: 15000 };
const publicAPI = axios.create(clientOptions);
const API = axios.create(clientOptions);
export const SESSION_STORAGE_KEY = 'family-tree-session';
let pendingRefresh;

function readSession() {
  const stored = localStorage.getItem(SESSION_STORAGE_KEY);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return null;
    }
  }

  // Older versions stored the JWTs separately. Use the original refresh JWT
  // payload as the session ID so both old tabs agree through the first rotation.
  const refresh = localStorage.getItem('refresh_token');
  if (!refresh) return null;
  return { id: refresh.split('.')[1], refresh, access: localStorage.getItem('access_token') };
}

export function getSessionId() {
  return readSession()?.id;
}

function removeLegacyTokens() {
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
}

function storeSession(session) {
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  removeLegacyTokens();
}

export function startSession({ access, refresh }) {
  if (!access || !refresh) throw new Error('The server did not return login tokens.');
  const id = refresh.split('.')[1];
  if (!id) throw new Error('The server returned an invalid login token.');
  storeSession({ id, access, refresh });
  return id;
}

export function clearSession() {
  removeLegacyTokens();
  localStorage.removeItem(SESSION_STORAGE_KEY);
}

function sessionChanged() {
  return new axios.CanceledError('The login session changed.');
}

function refreshAccess(sessionId, authorization) {
  if (pendingRefresh?.id === sessionId) return pendingRefresh.promise;

  const refresh = async () => {
    const session = readSession();
    if (session?.id !== sessionId) throw sessionChanged();
    if (session.access && authorization !== `Bearer ${session.access}`) return;

    try {
      const { data } = await publicAPI.post('/token/refresh/', { refresh: session.refresh });
      const latest = readSession();
      if (latest?.id !== sessionId) throw sessionChanged();
      if (!data.access) throw new Error('The server did not return an access token.');
      if (latest.refresh === session.refresh && latest.access === session.access) {
        storeSession({ id: sessionId, access: data.access, refresh: data.refresh || session.refresh });
      }
    } catch (error) {
      const latest = readSession();
      if (latest?.id !== sessionId) throw sessionChanged();
      if (latest.access !== session.access || latest.refresh !== session.refresh) return;
      if ([400, 401].includes(error.response?.status)) {
        clearSession();
        window.dispatchEvent(new Event('family-tree-session-expired'));
      }
      throw error;
    }
  };

  const task = navigator.locks
    ? navigator.locks.request(SESSION_STORAGE_KEY, refresh)
    : refresh();
  const promise = task.finally(() => {
    if (pendingRefresh?.promise === promise) pendingRefresh = undefined;
  });
  pendingRefresh = { id: sessionId, promise };
  return promise;
}

API.interceptors.request.use(config => {
  const session = readSession();
  if (config.retried && config.sessionId !== session?.id) throw sessionChanged();
  if (session?.access) config.headers.set('Authorization', `Bearer ${session.access}`);
  config.sessionId = session?.id;
  return config;
});

API.interceptors.response.use(response => {
  if (response.config.sessionId !== getSessionId()) throw sessionChanged();
  return response;
}, async error => {
  const request = error.config;
  if (error.response?.status !== 401 || !request?.sessionId || request.retried ||
      request.signal?.aborted) throw error;
  if (request.sessionId !== getSessionId()) throw sessionChanged();

  await refreshAccess(request.sessionId, request.headers.get('Authorization'));
  request.retried = true;
  return API(request);
});

export const register = data => publicAPI.post('/register/', data);
export const login = data => publicAPI.post('/token/', data);
export const fetchPersons = config => API.get('/persons/', config);
export const createPerson = data => API.post('/persons/', data);
export const updatePerson = (id, data) => API.patch(`/persons/${id}/`, data);
export const deletePerson = id => API.delete(`/persons/${id}/`);
export const fetchCurrentUser = config => API.get('/auth/me/', config);
export const updateCurrentUser = data => API.patch('/auth/me/', data);
export const fetchDashboardStats = config => API.get('/persons/dashboard_stats/', config);
export const deleteUserAccount = () => API.delete('/persons/delete_account/');
