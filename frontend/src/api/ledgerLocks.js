import apiClient, { unwrap } from './client';

export const ledgerLocksApi = {
  mine: () => unwrap(apiClient.get('/ledger-locks')),
  forSupplier: (supplierId) => unwrap(apiClient.get(`/ledger-locks/by-supplier/${supplierId}`)),
  get: (id) => unwrap(apiClient.get(`/ledger-locks/${id}`)),
  request: (payload) => unwrap(apiClient.post('/ledger-locks/request', payload)),
  confirm: (payload) => unwrap(apiClient.post('/ledger-locks/confirm', payload)),
  regenerateOtp: (id) => unwrap(apiClient.post(`/ledger-locks/${id}/regenerate-otp`)),
};
