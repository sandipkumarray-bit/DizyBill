using DigiBill.Application.DTOs.Notification;

namespace DigiBill.Application.Interfaces;

public interface INotificationService
{
    Task<NotificationListDto> GetAsync(int page, int pageSize, bool? unreadOnly, CancellationToken ct = default);
    Task<int> GetUnreadCountAsync(CancellationToken ct = default);
    Task<NotificationDto> MarkReadAsync(Guid id, CancellationToken ct = default);
    Task MarkAllReadAsync(CancellationToken ct = default);
    Task DeleteAsync(Guid id, CancellationToken ct = default);
    Task<NotificationDto> CreateForUserAsync(CreateNotificationDto dto, CancellationToken ct = default);
    Task<int> GenerateDueRemindersAsync(CancellationToken ct = default);
}
