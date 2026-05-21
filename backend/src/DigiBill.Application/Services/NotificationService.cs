using AutoMapper;
using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Notification;
using DigiBill.Application.Interfaces;
using DigiBill.Domain.Entities;
using DigiBill.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace DigiBill.Application.Services;

public class NotificationService : INotificationService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly IMapper _mapper;

    public NotificationService(IApplicationDbContext db, ICurrentUserService currentUser, IMapper mapper)
    {
        _db = db;
        _currentUser = currentUser;
        _mapper = mapper;
    }

    private Guid UserId => _currentUser.UserId ?? throw new UnauthorizedException();

    public async Task<NotificationListDto> GetAsync(int page, int pageSize, bool? unreadOnly, CancellationToken ct = default)
    {
        var userId = UserId;
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = _db.Notifications.AsNoTracking()
            .Where(n => n.UserId == userId && !n.IsDeleted);
        if (unreadOnly == true)
            query = query.Where(n => !n.IsRead);

        var total = await query.CountAsync(ct);
        var unread = await _db.Notifications.AsNoTracking()
            .CountAsync(n => n.UserId == userId && !n.IsDeleted && !n.IsRead, ct);

        var items = await query
            .OrderByDescending(n => n.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return new NotificationListDto
        {
            Items = _mapper.Map<List<NotificationDto>>(items),
            TotalCount = total,
            UnreadCount = unread,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<int> GetUnreadCountAsync(CancellationToken ct = default)
    {
        var userId = UserId;
        return await _db.Notifications.AsNoTracking()
            .CountAsync(n => n.UserId == userId && !n.IsDeleted && !n.IsRead, ct);
    }

    public async Task<NotificationDto> MarkReadAsync(Guid id, CancellationToken ct = default)
    {
        var userId = UserId;
        var notif = await _db.Notifications
            .FirstOrDefaultAsync(n => n.Id == id && n.UserId == userId && !n.IsDeleted, ct)
            ?? throw new NotFoundException("Notification not found.");

        if (!notif.IsRead)
        {
            notif.IsRead = true;
            notif.ReadAt = DateTime.UtcNow;
            await _db.SaveChangesAsync(ct);
        }
        return _mapper.Map<NotificationDto>(notif);
    }

    public async Task MarkAllReadAsync(CancellationToken ct = default)
    {
        var userId = UserId;
        var unread = await _db.Notifications
            .Where(n => n.UserId == userId && !n.IsDeleted && !n.IsRead)
            .ToListAsync(ct);
        foreach (var n in unread)
        {
            n.IsRead = true;
            n.ReadAt = DateTime.UtcNow;
        }
        await _db.SaveChangesAsync(ct);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct = default)
    {
        var userId = UserId;
        var notif = await _db.Notifications
            .FirstOrDefaultAsync(n => n.Id == id && n.UserId == userId && !n.IsDeleted, ct)
            ?? throw new NotFoundException("Notification not found.");
        notif.IsDeleted = true;
        notif.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
    }

    public async Task<NotificationDto> CreateForUserAsync(CreateNotificationDto dto, CancellationToken ct = default)
    {
        var notif = new Notification
        {
            UserId = dto.UserId,
            Type = dto.Type,
            Title = dto.Title,
            Message = dto.Message,
            Link = dto.Link,
            RelatedEntityId = dto.RelatedEntityId
        };
        _db.Notifications.Add(notif);
        await _db.SaveChangesAsync(ct);
        return _mapper.Map<NotificationDto>(notif);
    }

    public async Task<int> GenerateDueRemindersAsync(CancellationToken ct = default)
    {
        var userId = UserId;
        var today = DateTime.UtcNow.Date;
        var soon = today.AddDays(3);
        int created = 0;

        // Due in next 3 days
        var dueSoon = await _db.Bills.AsNoTracking()
            .Include(b => b.Supplier)
            .Where(b => b.UserId == userId && !b.IsDeleted
                && b.PaymentStatus != PaymentStatus.Paid
                && b.DueDate != null
                && b.DueDate >= today && b.DueDate <= soon)
            .ToListAsync(ct);

        foreach (var bill in dueSoon)
        {
            var exists = await _db.Notifications.AnyAsync(n =>
                n.UserId == userId && !n.IsDeleted
                && n.Type == NotificationType.DueReminder
                && n.RelatedEntityId == bill.Id
                && n.CreatedAt > DateTime.UtcNow.AddDays(-2), ct);
            if (exists) continue;

            _db.Notifications.Add(new Notification
            {
                UserId = userId,
                Type = NotificationType.DueReminder,
                Title = $"Bill {bill.BillNumber} due soon",
                Message = $"Bill from {bill.Supplier?.Name ?? "supplier"} (₹{bill.TotalAmount - bill.AmountPaid:F2}) is due on {bill.DueDate!.Value:dd-MMM-yyyy}.",
                Link = $"/bills/{bill.Id}",
                RelatedEntityId = bill.Id
            });
            created++;
        }

        // Overdue
        var overdue = await _db.Bills.AsNoTracking()
            .Include(b => b.Supplier)
            .Where(b => b.UserId == userId && !b.IsDeleted
                && b.PaymentStatus != PaymentStatus.Paid
                && b.DueDate != null && b.DueDate < today)
            .ToListAsync(ct);

        foreach (var bill in overdue)
        {
            var exists = await _db.Notifications.AnyAsync(n =>
                n.UserId == userId && !n.IsDeleted
                && n.Type == NotificationType.OverDue
                && n.RelatedEntityId == bill.Id
                && n.CreatedAt > DateTime.UtcNow.AddDays(-2), ct);
            if (exists) continue;

            _db.Notifications.Add(new Notification
            {
                UserId = userId,
                Type = NotificationType.OverDue,
                Title = $"Overdue: {bill.BillNumber}",
                Message = $"Bill from {bill.Supplier?.Name ?? "supplier"} is overdue by {(today - bill.DueDate!.Value.Date).Days} day(s). Outstanding ₹{bill.TotalAmount - bill.AmountPaid:F2}.",
                Link = $"/bills/{bill.Id}",
                RelatedEntityId = bill.Id
            });
            created++;
        }

        // Low stock
        var lowStock = await _db.Products.AsNoTracking()
            .Where(p => p.UserId == userId && !p.IsDeleted
                && p.ReorderLevel > 0
                && p.StockQuantity <= p.ReorderLevel)
            .ToListAsync(ct);

        foreach (var p in lowStock)
        {
            var exists = await _db.Notifications.AnyAsync(n =>
                n.UserId == userId && !n.IsDeleted
                && n.Type == NotificationType.LowStock
                && n.RelatedEntityId == p.Id
                && n.CreatedAt > DateTime.UtcNow.AddDays(-3), ct);
            if (exists) continue;

            _db.Notifications.Add(new Notification
            {
                UserId = userId,
                Type = NotificationType.LowStock,
                Title = $"Low stock: {p.Name}",
                Message = $"Current stock {p.StockQuantity:F2} {p.Unit ?? ""} is at or below reorder level {p.ReorderLevel:F2}.",
                Link = "/inventory",
                RelatedEntityId = p.Id
            });
            created++;
        }

        if (created > 0)
            await _db.SaveChangesAsync(ct);
        return created;
    }
}
