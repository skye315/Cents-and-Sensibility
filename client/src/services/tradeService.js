import api from '../api/axios';

export const getPortfolio = () => api.get('/api/trades/portfolio');
export const placeTrade = (trade) => api.post('/api/trades', trade);
