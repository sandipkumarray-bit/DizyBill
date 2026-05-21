import apiClient, { unwrap } from './client';

export const dashboardApi = {
  summary: () => unwrap(apiClient.get('/dashboard/summary')),
  monthlyTrend: (months = 6) => unwrap(apiClient.get('/dashboard/monthly-trend', { params: { months } })),
  supplierSpend: (top = 5) => unwrap(apiClient.get('/dashboard/supplier-spend', { params: { top } })),
  productSpend: (top = 5) => unwrap(apiClient.get('/dashboard/product-spend', { params: { top } })),
  upcomingDues: (days = 7) => unwrap(apiClient.get('/dashboard/upcoming-dues', { params: { days } })),
};
