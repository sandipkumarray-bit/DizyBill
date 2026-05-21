using AutoMapper;
using DigiBill.Application.Common;
using DigiBill.Application.DTOs.SupplierLink;
using DigiBill.Application.Interfaces;
using DigiBill.Domain.Entities;
using DigiBill.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace DigiBill.Application.Services;

public class SupplierLinkService : ISupplierLinkService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly IMapper _mapper;

    public SupplierLinkService(IApplicationDbContext db, ICurrentUserService currentUser, IMapper mapper)
    {
        _db = db;
        _currentUser = currentUser;
        _mapper = mapper;
    }

    private Guid UserId => _currentUser.UserId ?? throw new UnauthorizedException();

    private async Task<User> RequireUserAsync(CancellationToken ct)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == UserId, ct)
            ?? throw new UnauthorizedException();
        return user;
    }

    public async Task<List<SearchShopkeeperDto>> SearchShopkeepersAsync(string query, CancellationToken ct = default)
    {
        var supplierUser = await RequireUserAsync(ct);
        if (supplierUser.Role != UserRole.Supplier)
            throw new AppException("Only supplier accounts can search shopkeepers.", 403);

        if (string.IsNullOrWhiteSpace(query) || query.Trim().Length < 2)
            return new();
        var term = query.Trim().ToLower();

        var existing = await _db.SupplierLinks.AsNoTracking()
            .Where(l => l.SupplierUserId == supplierUser.Id && !l.IsDeleted)
            .Select(l => l.ShopkeeperUserId)
            .ToListAsync(ct);

        var matches = await _db.Users.AsNoTracking()
            .Where(u => u.Role == UserRole.Shopkeeper && !u.IsDeleted &&
                (u.ShopName.ToLower().Contains(term) ||
                 u.PhoneNumber.Contains(term) ||
                 u.Email.ToLower().Contains(term) ||
                 u.Name.ToLower().Contains(term)))
            .Take(20)
            .ToListAsync(ct);

        return matches.Select(u => new SearchShopkeeperDto
        {
            Id = u.Id,
            Name = u.Name,
            ShopName = u.ShopName,
            PhoneNumber = u.PhoneNumber,
            ShopAddress = u.ShopAddress,
            AlreadyLinked = existing.Contains(u.Id)
        }).ToList();
    }

    public async Task<SupplierLinkDto> RequestLinkAsync(RequestLinkDto dto, CancellationToken ct = default)
    {
        var supplierUser = await RequireUserAsync(ct);
        if (supplierUser.Role != UserRole.Supplier)
            throw new AppException("Only supplier accounts can initiate links.", 403);

        var shopkeeper = await _db.Users.AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == dto.ShopkeeperUserId && u.Role == UserRole.Shopkeeper && !u.IsDeleted, ct)
            ?? throw new NotFoundException("Shopkeeper not found.");

        var existing = await _db.SupplierLinks
            .FirstOrDefaultAsync(l => l.SupplierUserId == supplierUser.Id && l.ShopkeeperUserId == shopkeeper.Id && !l.IsDeleted, ct);

        SupplierLink link;
        if (existing != null)
        {
            if (existing.Status == SupplierLinkStatus.Active)
                throw new AppException("Already linked to this shopkeeper.", 409);
            existing.Status = SupplierLinkStatus.Pending;
            existing.Message = dto.Message;
            existing.RespondedAt = null;
            existing.UpdatedAt = DateTime.UtcNow;
            link = existing;
        }
        else
        {
            link = new SupplierLink
            {
                SupplierUserId = supplierUser.Id,
                ShopkeeperUserId = shopkeeper.Id,
                Status = SupplierLinkStatus.Pending,
                Message = dto.Message
            };
            _db.SupplierLinks.Add(link);
        }

        _db.Notifications.Add(new Notification
        {
            UserId = shopkeeper.Id,
            Type = NotificationType.System,
            Title = $"{supplierUser.ShopName} wants to connect",
            Message = $"Supplier {supplierUser.ShopName} ({supplierUser.PhoneNumber}) has sent you a connection request.{(string.IsNullOrEmpty(dto.Message) ? "" : " Note: " + dto.Message)}",
            Link = "/supplier-links",
            RelatedEntityId = link.Id
        });

        await _db.SaveChangesAsync(ct);
        return await BuildDtoAsync(link.Id, ct);
    }

    public async Task<SupplierLinkDto> RespondAsync(Guid linkId, RespondLinkDto dto, CancellationToken ct = default)
    {
        var shopkeeper = await RequireUserAsync(ct);
        if (shopkeeper.Role != UserRole.Shopkeeper)
            throw new AppException("Only shopkeeper accounts can respond to link requests.", 403);

        var link = await _db.SupplierLinks
            .FirstOrDefaultAsync(l => l.Id == linkId && l.ShopkeeperUserId == shopkeeper.Id && !l.IsDeleted, ct)
            ?? throw new NotFoundException("Link request not found.");

        if (link.Status != SupplierLinkStatus.Pending)
            throw new AppException("This request has already been responded to.", 409);

        var supplierUser = await _db.Users.AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == link.SupplierUserId, ct);

        if (dto.Accept)
        {
            link.Status = SupplierLinkStatus.Active;
            link.RespondedAt = DateTime.UtcNow;

            // Auto-create / link supplier entity in shopkeeper's ledger
            if (supplierUser != null)
            {
                var entity = await _db.Suppliers
                    .FirstOrDefaultAsync(s => s.UserId == shopkeeper.Id && !s.IsDeleted
                        && (s.PhoneNumber == supplierUser.PhoneNumber || s.Email == supplierUser.Email), ct);
                if (entity == null)
                {
                    entity = new Supplier
                    {
                        UserId = shopkeeper.Id,
                        Name = supplierUser.ShopName,
                        ContactPerson = supplierUser.Name,
                        PhoneNumber = supplierUser.PhoneNumber,
                        Email = supplierUser.Email,
                        Address = supplierUser.ShopAddress,
                        GstNumber = supplierUser.GstNumber,
                        Notes = "Auto-created via supplier link."
                    };
                    _db.Suppliers.Add(entity);
                    await _db.SaveChangesAsync(ct);
                }
                link.SupplierEntityId = entity.Id;
            }

            _db.Notifications.Add(new Notification
            {
                UserId = link.SupplierUserId,
                Type = NotificationType.System,
                Title = $"Link accepted by {shopkeeper.ShopName}",
                Message = $"{shopkeeper.ShopName} accepted your connection request. You can now send digital invoices.",
                Link = "/supplier/shopkeepers",
                RelatedEntityId = link.Id
            });
        }
        else
        {
            link.Status = SupplierLinkStatus.Rejected;
            link.RespondedAt = DateTime.UtcNow;
            _db.Notifications.Add(new Notification
            {
                UserId = link.SupplierUserId,
                Type = NotificationType.System,
                Title = $"Link rejected by {shopkeeper.ShopName}",
                Message = $"{shopkeeper.ShopName} declined your connection request.",
                Link = "/supplier/shopkeepers",
                RelatedEntityId = link.Id
            });
        }
        link.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        return await BuildDtoAsync(link.Id, ct);
    }

    public async Task RevokeAsync(Guid linkId, CancellationToken ct = default)
    {
        var userId = UserId;
        var link = await _db.SupplierLinks
            .FirstOrDefaultAsync(l => l.Id == linkId && !l.IsDeleted
                && (l.SupplierUserId == userId || l.ShopkeeperUserId == userId), ct)
            ?? throw new NotFoundException("Link not found.");
        link.Status = SupplierLinkStatus.Revoked;
        link.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
    }

    public async Task<List<SupplierLinkDto>> GetMyLinksAsync(CancellationToken ct = default)
    {
        var user = await RequireUserAsync(ct);
        IQueryable<SupplierLink> query = _db.SupplierLinks.AsNoTracking()
            .Include(l => l.SupplierUser)
            .Include(l => l.ShopkeeperUser)
            .Where(l => !l.IsDeleted);

        if (user.Role == UserRole.Supplier)
            query = query.Where(l => l.SupplierUserId == user.Id);
        else
            query = query.Where(l => l.ShopkeeperUserId == user.Id);

        var links = await query.OrderByDescending(l => l.CreatedAt).ToListAsync(ct);
        return links.Select(MapLink).ToList();
    }

    private async Task<SupplierLinkDto> BuildDtoAsync(Guid linkId, CancellationToken ct)
    {
        var link = await _db.SupplierLinks.AsNoTracking()
            .Include(l => l.SupplierUser)
            .Include(l => l.ShopkeeperUser)
            .FirstOrDefaultAsync(l => l.Id == linkId, ct)
            ?? throw new NotFoundException("Link not found.");
        return MapLink(link);
    }

    private static SupplierLinkDto MapLink(SupplierLink l) => new()
    {
        Id = l.Id,
        SupplierUserId = l.SupplierUserId,
        SupplierUserName = l.SupplierUser?.Name ?? "",
        SupplierShopName = l.SupplierUser?.ShopName ?? "",
        ShopkeeperUserId = l.ShopkeeperUserId,
        ShopkeeperUserName = l.ShopkeeperUser?.Name ?? "",
        ShopkeeperShopName = l.ShopkeeperUser?.ShopName ?? "",
        SupplierEntityId = l.SupplierEntityId,
        Status = l.Status,
        Message = l.Message,
        RespondedAt = l.RespondedAt,
        CreatedAt = l.CreatedAt
    };
}
