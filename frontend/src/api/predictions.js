import apiClient, { unwrap } from './client';

export const predictionsApi = {
  monthly: (params = {}) => unwrap(apiClient.get('/predictions/monthly-forecast', { params })),
  reorder: () => unwrap(apiClient.get('/predictions/reorder')),
  topProducts: () => unwrap(apiClient.get('/predictions/top-products')),
  anomalies: () => unwrap(apiClient.get('/predictions/anomalies')),
  health: () => unwrap(apiClient.get('/predictions/health')),
};
