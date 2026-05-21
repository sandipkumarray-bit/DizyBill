import apiClient, { unwrap } from './client';

export const paymentsApi = {
  byBill: (billId) => unwrap(apiClient.get(`/payments/by-bill/${billId}`)),
  create: (payload) => unwrap(apiClient.post('/payments', payload)),
  verify: (payload) => unwrap(apiClient.post('/payments/verify', payload)),
  resendOtp: (id) => unwrap(apiClient.post(`/payments/${id}/resend-otp`)),
  payNow: (payload) => unwrap(apiClient.post('/payments/pay-now', payload)),
  remove: (id) => unwrap(apiClient.delete(`/payments/${id}`)),
};
