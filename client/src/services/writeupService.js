import api from '../api/axios';

export const listWriteups = (params) => api.get('/api/writeups', { params });
export const getWriteup = (id) => api.get(`/api/writeups/${id}`);
export const getPublicProfile = (userId) => api.get(`/api/writeups/public-profile/${userId}`);
export const createWriteup = (writeup) => api.post('/api/writeups', writeup);
export const updateWriteup = (id, changes) => api.put(`/api/writeups/${id}`, changes);
export const deleteWriteup = (id) => api.delete(`/api/writeups/${id}`);
