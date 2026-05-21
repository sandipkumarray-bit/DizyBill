import apiClient, { unwrap } from './client';

export const suppliersApi = {
  list: () => unwrap(apiClient.get('/suppliers')),
  get: (id) => unwrap(apiClient.get(`/suppliers/${id}`)),
  create: (payload) => unwrap(apiClient.post('/suppliers', payload)),
  update: (id, payload) => unwrap(apiClient.put(`/suppliers/${id}`, payload)),
  remove: (id) => unwrap(apiClient.delete(`/suppliers/${id}`)),
};
