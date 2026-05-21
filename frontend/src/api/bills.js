import apiClient, { unwrap } from './client';

export const billsApi = {
  list: (params = {}) => unwrap(apiClient.get('/bills', { params })),
  get: (id) => unwrap(apiClient.get(`/bills/${id}`)),
  create: (payload) => unwrap(apiClient.post('/bills', payload)),
  update: (id, payload) => unwrap(apiClient.put(`/bills/${id}`, payload)),
  remove: (id) => unwrap(apiClient.delete(`/bills/${id}`)),
  uploadImage: (file) => {
    const form = new FormData();
    form.append('file', file);
    return unwrap(
      apiClient.post('/bills/upload-image', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    );
  },
};
