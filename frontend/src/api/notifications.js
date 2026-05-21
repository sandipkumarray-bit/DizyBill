import apiClient, { unwrap } from './client';

export const notificationsApi = {
  list: (params = {}) => unwrap(apiClient.get('/notifications', { params })),
  unreadCount: () => unwrap(apiClient.get('/notifications/unread-count')),
  markRead: (id) => unwrap(apiClient.post(`/notifications/${id}/read`)),
  markAllRead: () => unwrap(apiClient.post('/notifications/read-all')),
  remove: (id) => unwrap(apiClient.delete(`/notifications/${id}`)),
  generateReminders: () => unwrap(apiClient.post('/notifications/generate-reminders')),
};
