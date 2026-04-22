import axios from 'axios';

const API = axios.create({ baseURL: 'http://localhost:8000/api' });

API.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const register = (data) => API.post('/register/', data);
export const login = (data) => API.post('/token/', data);
export const fetchPersons = () => API.get('/persons/');
export const createPerson = (data) => API.post('/persons/', data, {
  headers: { 'Content-Type': 'multipart/form-data' }
});
export const updatePerson = (id, data) => API.put(`/persons/${id}/`, data, {
  headers: { 'Content-Type': 'multipart/form-data' }
});
export const deletePerson = (id) => API.delete(`/persons/${id}/`);
export const fetchCurrentUser = () => API.get('/auth/me/');
export const fetchDashboardStats = () => API.get('/persons/dashboard_stats/');
export const deleteUserAccount = () => API.delete('/persons/delete_account/');