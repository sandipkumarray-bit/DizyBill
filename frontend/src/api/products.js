import apiClient, { unwrap } from './client';

export const productsApi = {
  list: (params = {}) => unwrap(apiClient.get('/products', { params })),
  lowStock: () => unwrap(apiClient.get('/products/low-stock')),
  categories: () => unwrap(apiClient.get('/products/categories')),
  get: (id) => unwrap(apiClient.get(`/products/${id}`)),
  create: (payload) => unwrap(apiClient.post('/products', payload)),
  update: (id, payload) => unwrap(apiClient.put(`/products/${id}`, payload)),
  remove: (id) => unwrap(apiClient.delete(`/products/${id}`)),
  adjustStock: (id, payload) => unwrap(apiClient.post(`/products/${id}/adjust-stock`, payload)),
};
