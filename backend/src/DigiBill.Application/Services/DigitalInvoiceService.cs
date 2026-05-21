using AutoMapper;
using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Bill;
using DigiBill.Application.DTOs.DigitalInvoice;
using DigiBill.Application.Interfaces;
using DigiBill.Domain.Entities;
using DigiBill.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace DigiBill.Application.Services;

public class DigitalInvoiceService : IDigitalInvoiceService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly IMapper _mapper;
    private readonly ICacheInvalidator _cache;

    public DigitalInvoiceService(IApplicationDbContext db, ICurrentUserService currentUser, IMapper mapper, ICacheInvalidator cache)
    {
        _db = db;
        _currentUser = currentUser;
        _mapper = mapper;
        _cache = cache;
    }

    private Guid UserId => _currentUser.UserId ?? throw new UnauthorizedException();

    public async Task<BillDto> CreateAsync(CreateDigitalInvoiceDto dto, CancellationToken ct = default)
    {
        var supplierUser = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == UserId, ct)
            ?? throw new UnauthorizedException();
        if (supplierUser.Role != UserRole.Supplier)
            throw new AppException("Only supplier accounts can send digital invoices.", 403);

        var link = await _db.SupplierLinks
            .FirstOrDefaultAsync(l => l.SupplierUserId == supplierUser.Id
                && l.ShopkeeperUserId == dto.ShopkeeperUserId
                && l.Status == SupplierLinkStatus.Active && !l.IsDeleted, ct)
            ?? throw new AppException("No active link to this shopkeeper.", 403);

        if (link.SupplierEntityId == null)
            throw new AppException("Supplier entity is not linked. Ask the shopkeeper to re-accept the connection.", 409);

        if (dto.Items == null || dto.Items.Count == 0)
            throw new AppException("At least one bill item is required.");

        var items = dto.Items.Select(i => new BillItem
        {
            ProductName = i.ProductName.Trim(),
            Unit = i.Unit,
            Quantity = i.Quantity,
            UnitPrice = i.UnitPrice,
            TotalPrice = Math.Round(i.Quantity * i.UnitPrice, 2)
        }).ToList();

        var subTotal = items.Sum(i => i.TotalPrice);
        var total = Math.Max(0, subTotal + dto.TaxAmount - dto.DiscountAmount);

        var bill = new Bill
        {
            UserId = dto.ShopkeeperUserId,
            SupplierId = link.SupplierEntityId.Value,
            BillNumber = string.IsNullOrWhiteSpace(dto.BillNumber)
                ? $"DIG-{DateTime.UtcNow:yyyyMMddHHmmss}-{Random.Shared.Next(100, 999)}"
                : dto.BillNumber.Trim(),
            BillDate = dto.BillDate == default ? DateTime.UtcNow : dto.BillDate,
            DueDate = dto.DueDate,
            SubTotal = subTotal,
            TaxAmount = dto.TaxAmount,
            DiscountAmount = dto.DiscountAmount,
            TotalAmount = total,
            AmountPaid = 0,
            PaymentStatus = PaymentStatus.Pending,
            Notes = dto.Notes,
            IsDigital = true,
            CreatedBySupplierUserId = supplierUser.Id,
            Items = items
        };
        _db.Bills.Add(bill);

        _db.Notifications.Add(new Notification
        {
            UserId = dto.ShopkeeperUserId,
            Type = NotificationType.DigitalInvoice,
            Title = $"New invoice from {supplierUser.ShopName}",
            Message = $"₹{total:F2} digital invoice received from {supplierUser.ShopName}. Bill: {bill.BillNumber}.",
            Link = $"/bills/{bill.Id}",
            RelatedEntityId = bill.Id
        });

        await _db.SaveChangesAsync(ct);

        // Invalidate both sides: the shopkeeper's bill/dashboard view AND this supplier's dashboard.
        _cache.Invalidate(ICacheInvalidator.UserTag(dto.ShopkeeperUserId, "dashboard"));
        _cache.Invalidate(ICacheInvalidator.UserTag(supplierUser.Id, "supplier-dashboard"));

        var saved = await _db.Bills.AsNoTracking()
            .Include(b => b.Supplier)
            .Include(b => b.Items)
            .FirstOrDefaultAsync(b => b.Id == bill.Id, ct)!;
        return _mapper.Map<BillDto>(saved!);
    }

    public async Task<PagedResult<DigitalInvoiceListItemDto>> GetSentAsync(int page, int pageSize, string? search, CancellationToken ct = default)
    {
        var supplierUser = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == UserId, ct)
            ?? throw new UnauthorizedException();
        if (supplierUser.Role != UserRole.Supplier)
            throw new AppException("Only supplier accounts can list digital invoices.", 403);

        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = _db.Bills.AsNoTracking()
            .Where(b => b.IsDigital && b.CreatedBySupplierUserId == supplierUser.Id && !b.IsDeleted);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(b => b.BillNumber.ToLower().Contains(term));
        }
        var total = await query.CountAsync(ct);
        var shopkeeperIds = await query.Select(b => b.UserId).Distinct().ToListAsync(ct);
        var shopkeepers = await _db.Users.AsNoTracking()
            .Where(u => shopkeeperIds.Contains(u.Id))
            .Select(u => new { u.Id, u.ShopName })
            .ToDictionaryAsync(u => u.Id, u => u.ShopName, ct);

        var items = await query
            .OrderByDescending(b => b.BillDate)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(b => new
            {
                b.Id,
                b.UserId,
                b.BillNumber,
                b.BillDate,
                b.DueDate,
                b.TotalAmount,
                b.AmountPaid,
                b.PaymentStatus
            })
            .ToListAsync(ct);

        var result = items.Select(b => new DigitalInvoiceListItemDto
        {
            Id = b.Id,
            ShopkeeperUserId = b.UserId,
            ShopkeeperShopName = shopkeepers.TryGetValue(b.UserId, out var name) ? name : "",
            BillNumber = b.BillNumber,
            BillDate = b.BillDate,
            DueDate = b.DueDate,
            TotalAmount = b.TotalAmount,
            AmountPaid = b.AmountPaid,
            AmountDue = b.TotalAmount - b.AmountPaid,
            PaymentStatusName = b.PaymentStatus.ToString()
        }).ToList();

        return new PagedResult<DigitalInvoiceListItemDto>
        {
            Items = result,
            TotalCount = total,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<BillDto> GetByIdAsync(Guid id, CancellationToken ct = default)
    {
        var supplierUser = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == UserId, ct)
            ?? throw new UnauthorizedException();
        if (supplierUser.Role != UserRole.Supplier)
            throw new AppException("Only supplier accounts can view sent invoices.", 403);

        var bill = await _db.Bills.AsNoTracking()
            .Include(b => b.Supplier)
            .Include(b => b.Items)
            .AsSplitQuery()
            .FirstOrDefaultAsync(b => b.Id == id && b.CreatedBySupplierUserId == supplierUser.Id && b.IsDigital && !b.IsDeleted, ct)
            ?? throw new NotFoundException("Invoice not found.");
        return _mapper.Map<BillDto>(bill);
    }
}
