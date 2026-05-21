import apiClient, { unwrap } from './client';

export const salesApi = {
  list: (params = {}) => unwrap(apiClient.get('/sales', { params })),
  get: (id) => unwrap(apiClient.get(`/sales/${id}`)),
  create: (payload) => unwrap(apiClient.post('/sales', payload)),
  remove: (id) => unwrap(apiClient.delete(`/sales/${id}`)),
};
