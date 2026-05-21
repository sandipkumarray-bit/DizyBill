using DigiBill.Domain.Enums;

namespace DigiBill.Domain.Entities;

public class Notification : BaseEntity
{
    public Guid UserId { get; set; }
    public NotificationType Type { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string? Link { get; set; }                // e.g. "/bills/{id}"
    public Guid? RelatedEntityId { get; set; }       // e.g. BillId
    public bool IsRead { get; set; }
    public DateTime? ReadAt { get; set; }

    public User? User { get; set; }
}
