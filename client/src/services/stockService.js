import api from '../api/axios';

export const searchStocks = (criteria) => api.get('/api/stocks/search', { params: { criteria } });
export const getTrending = () => api.get('/api/stocks/trending');
export const getUpdates = () => api.get('/api/stocks/updates');
export const getStock = (symbol) => api.get(`/api/stocks/${encodeURIComponent(symbol)}`);
export const toggleWatch = (symbol) => api.post(`/api/stocks/${encodeURIComponent(symbol)}/watch`);
