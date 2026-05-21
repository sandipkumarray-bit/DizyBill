import apiClient, { unwrap } from './client';

export const supplierDashboardApi = {
  summary: () => unwrap(apiClient.get('/supplier-dashboard/summary')),
};
