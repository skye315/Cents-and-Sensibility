import api from '../api/axios';

export const login = (username, password) => api.post('/api/auth/login', { username, password });
export const register = (formData) => api.post('/api/auth/register', formData);
export const logout = () => api.post('/api/auth/logout');
export const getSession = () => api.get('/api/auth/session');
export const updateProfile = (payload) => api.put('/api/auth/profile', payload);
