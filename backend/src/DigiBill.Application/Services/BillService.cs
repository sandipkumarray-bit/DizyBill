using AutoMapper;
using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Bill;
using DigiBill.Application.Interfaces;
using DigiBill.Domain.Entities;
using DigiBill.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace DigiBill.Application.Services;

public class BillService : IBillService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly IMapper _mapper;
    private readonly ICacheInvalidator _cache;

    public BillService(IApplicationDbContext db, ICurrentUserService currentUser, IMapper mapper, ICacheInvalidator cache)
    {
        _db = db;
        _currentUser = currentUser;
        _mapper = mapper;
        _cache = cache;
    }

    private Guid UserId => _currentUser.UserId ?? throw new UnauthorizedException();

    private void InvalidateUserAggregates(Guid userId)
    {
        _cache.Invalidate(ICacheInvalidator.UserTag(userId, "dashboard"));
        _cache.Invalidate(ICacheInvalidator.UserTag(userId, "predictions"));
        _cache.Invalidate(ICacheInvalidator.UserTag(userId, "supplier-dashboard"));
    }

    public async Task<PagedResult<BillListItemDto>> GetAllAsync(
        int page,
        int pageSize,
        string? search,
        Guid? supplierId,
        PaymentStatus? status,
        DateTime? from,
        DateTime? to,
        CancellationToken ct = default)
    {
        var userId = UserId;
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = _db.Bills.AsNoTracking()
            .Include(b => b.Supplier)
            .Where(b => b.UserId == userId && !b.IsDeleted);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(b =>
                b.BillNumber.ToLower().Contains(term) ||
                (b.Supplier != null && b.Supplier.Name.ToLower().Contains(term)));
        }
        if (supplierId.HasValue)
            query = query.Where(b => b.SupplierId == supplierId.Value);
        if (status.HasValue)
            query = query.Where(b => b.PaymentStatus == status.Value);
        if (from.HasValue)
            query = query.Where(b => b.BillDate >= from.Value);
        if (to.HasValue)
            query = query.Where(b => b.BillDate <= to.Value);

        var total = await query.CountAsync(ct);
        var items = await query
            .OrderByDescending(b => b.BillDate)
            .ThenByDescending(b => b.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return new PagedResult<BillListItemDto>
        {
            Items = _mapper.Map<List<BillListItemDto>>(items),
            TotalCount = total,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<BillDto> GetByIdAsync(Guid id, CancellationToken ct = default)
    {
        var userId = UserId;
        var bill = await _db.Bills.AsNoTracking()
            .Include(b => b.Supplier)
            .Include(b => b.Items)
            .AsSplitQuery()  // avoid cartesian explosion across Items rows
            .FirstOrDefaultAsync(b => b.Id == id && b.UserId == userId && !b.IsDeleted, ct)
            ?? throw new NotFoundException("Bill not found.");

        return _mapper.Map<BillDto>(bill);
    }

    public async Task<BillDto> CreateAsync(CreateBillDto dto, CancellationToken ct = default)
    {
        var userId = UserId;
        var supplier = await _db.Suppliers
            .FirstOrDefaultAsync(s => s.Id == dto.SupplierId && s.UserId == userId && !s.IsDeleted, ct)
            ?? throw new NotFoundException("Supplier not found.");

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
            UserId = userId,
            SupplierId = supplier.Id,
            BillNumber = string.IsNullOrWhiteSpace(dto.BillNumber)
                ? GenerateBillNumber()
                : dto.BillNumber.Trim(),
            BillDate = dto.BillDate,
            DueDate = dto.DueDate,
            SubTotal = subTotal,
            TaxAmount = dto.TaxAmount,
            DiscountAmount = dto.DiscountAmount,
            TotalAmount = total,
            AmountPaid = 0,
            PaymentStatus = PaymentStatus.Pending,
            Notes = dto.Notes,
            ImageUrl = dto.ImageUrl,
            IsScanned = dto.IsScanned,
            Items = items
        };

        _db.Bills.Add(bill);
        await AutoUpdateInventoryFromPurchaseAsync(userId, items, ct);
        await _db.SaveChangesAsync(ct);
        InvalidateUserAggregates(userId);

        return await GetByIdAsync(bill.Id, ct);
    }

    private async Task AutoUpdateInventoryFromPurchaseAsync(Guid userId, List<BillItem> items, CancellationToken ct)
    {
        // For each line item, if a Product with the same (case-insensitive) name exists, bump stock + update last purchase price.
        var names = items.Select(i => i.ProductName.Trim().ToLower()).Distinct().ToList();
        var products = await _db.Products
            .Where(p => p.UserId == userId && !p.IsDeleted && names.Contains(p.Name.ToLower()))
            .ToListAsync(ct);

        foreach (var item in items)
        {
            var match = products.FirstOrDefault(p =>
                string.Equals(p.Name, item.ProductName, StringComparison.OrdinalIgnoreCase));
            if (match == null) continue;
            match.StockQuantity += item.Quantity;
            if (item.UnitPrice > 0)
                match.LastPurchasePrice = item.UnitPrice;
            match.UpdatedAt = DateTime.UtcNow;
        }
    }

    public async Task<BillDto> UpdateAsync(Guid id, UpdateBillDto dto, CancellationToken ct = default)
    {
        var userId = UserId;
        var bill = await _db.Bills
            .Include(b => b.Items)
            .FirstOrDefaultAsync(b => b.Id == id && b.UserId == userId && !b.IsDeleted, ct)
            ?? throw new NotFoundException("Bill not found.");

        if (bill.IsLocked)
            throw new AppException("Bill is locked. Cannot modify bills inside a confirmed ledger lock period.", 409);

        if (dto.Items == null || dto.Items.Count == 0)
            throw new AppException("At least one bill item is required.");

        var supplier = await _db.Suppliers
            .FirstOrDefaultAsync(s => s.Id == dto.SupplierId && s.UserId == userId && !s.IsDeleted, ct)
            ?? throw new NotFoundException("Supplier not found.");

        foreach (var oldItem in bill.Items.ToList())
            _db.BillItems.Remove(oldItem);

        var items = dto.Items.Select(i => new BillItem
        {
            BillId = bill.Id,
            ProductName = i.ProductName.Trim(),
            Unit = i.Unit,
            Quantity = i.Quantity,
            UnitPrice = i.UnitPrice,
            TotalPrice = Math.Round(i.Quantity * i.UnitPrice, 2)
        }).ToList();

        var subTotal = items.Sum(i => i.TotalPrice);
        var total = Math.Max(0, subTotal + dto.TaxAmount - dto.DiscountAmount);

        bill.SupplierId = supplier.Id;
        bill.BillNumber = string.IsNullOrWhiteSpace(dto.BillNumber)
            ? bill.BillNumber
            : dto.BillNumber.Trim();
        bill.BillDate = dto.BillDate;
        bill.DueDate = dto.DueDate;
        bill.SubTotal = subTotal;
        bill.TaxAmount = dto.TaxAmount;
        bill.DiscountAmount = dto.DiscountAmount;
        bill.TotalAmount = total;
        bill.Notes = dto.Notes;
        bill.ImageUrl = dto.ImageUrl;
        bill.IsScanned = dto.IsScanned;
        bill.UpdatedAt = DateTime.UtcNow;
        bill.Items = items;

        RecalculatePaymentStatus(bill);
        await _db.SaveChangesAsync(ct);
        InvalidateUserAggregates(userId);

        return await GetByIdAsync(bill.Id, ct);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct = default)
    {
        var userId = UserId;
        var bill = await _db.Bills
            .FirstOrDefaultAsync(b => b.Id == id && b.UserId == userId && !b.IsDeleted, ct)
            ?? throw new NotFoundException("Bill not found.");
        if (bill.IsLocked)
            throw new AppException("Bill is locked. Cannot delete bills inside a confirmed ledger lock period.", 409);
        bill.IsDeleted = true;
        bill.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        InvalidateUserAggregates(userId);
    }

    private static void RecalculatePaymentStatus(Bill bill)
    {
        if (bill.AmountPaid <= 0)
            bill.PaymentStatus = PaymentStatus.Pending;
        else if (bill.AmountPaid >= bill.TotalAmount)
            bill.PaymentStatus = PaymentStatus.Paid;
        else
            bill.PaymentStatus = PaymentStatus.PartiallyPaid;
    }

    private static string GenerateBillNumber() =>
        $"BILL-{DateTime.UtcNow:yyyyMMddHHmmss}-{Random.Shared.Next(100, 999)}";
}
