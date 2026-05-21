import apiClient, { unwrap } from './client';

export const digitalInvoicesApi = {
  list: (params = {}) => unwrap(apiClient.get('/supplier-invoices', { params })),
  get: (id) => unwrap(apiClient.get(`/supplier-invoices/${id}`)),
  create: (payload) => unwrap(apiClient.post('/supplier-invoices', payload)),
};
