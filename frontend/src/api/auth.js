import apiClient, { unwrap } from './client';

export const authApi = {
  login: (payload) => unwrap(apiClient.post('/auth/login', payload)),
  register: (payload) => unwrap(apiClient.post('/auth/register', payload)),
  me: () => unwrap(apiClient.get('/auth/me')),
};
