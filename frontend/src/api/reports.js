import apiClient, { unwrap } from './client';

export const reportsApi = {
  gstMonthly: (year, month) =>
    unwrap(apiClient.get('/reports/gst', { params: { year, month } })),
};
