import apiClient, { unwrap } from './client';

export const supplierLinksApi = {
  search: (q) => unwrap(apiClient.get('/supplier-links/search', { params: { q } })),
  my: () => unwrap(apiClient.get('/supplier-links/my')),
  request: (payload) => unwrap(apiClient.post('/supplier-links/request', payload)),
  respond: (id, payload) => unwrap(apiClient.post(`/supplier-links/${id}/respond`, payload)),
  revoke: (id) => unwrap(apiClient.post(`/supplier-links/${id}/revoke`)),
};
