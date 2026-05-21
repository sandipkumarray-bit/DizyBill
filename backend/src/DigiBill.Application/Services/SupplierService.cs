using AutoMapper;
using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Bill;
using DigiBill.Application.DTOs.Supplier;
using DigiBill.Application.Interfaces;
using DigiBill.Domain.Entities;
using DigiBill.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace DigiBill.Application.Services;

public class SupplierService : ISupplierService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly IMapper _mapper;
    private readonly ICacheInvalidator _cache;

    public SupplierService(IApplicationDbContext db, ICurrentUserService currentUser, IMapper mapper, ICacheInvalidator cache)
    {
        _db = db;
        _currentUser = currentUser;
        _mapper = mapper;
        _cache = cache;
    }

    private Guid UserId => _currentUser.UserId
        ?? throw new UnauthorizedException();

    private void InvalidateUserAggregates(Guid userId) =>
        _cache.Invalidate(ICacheInvalidator.UserTag(userId, "dashboard"));

    public async Task<List<SupplierDto>> GetAllAsync(string? search, CancellationToken ct = default)
    {
        var userId = UserId;
        var query = _db.Suppliers.AsNoTracking().Where(s => s.UserId == userId && !s.IsDeleted);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(s =>
                s.Name.ToLower().Contains(term) ||
                s.PhoneNumber.Contains(term) ||
                (s.Category != null && s.Category.ToLower().Contains(term)));
        }

        var suppliers = await query.OrderBy(s => s.Name).ToListAsync(ct);

        var supplierIds = suppliers.Select(s => s.Id).ToList();
        var billStats = await _db.Bills.AsNoTracking()
            .Where(b => b.UserId == userId && !b.IsDeleted && supplierIds.Contains(b.SupplierId))
            .GroupBy(b => b.SupplierId)
            .Select(g => new
            {
                SupplierId = g.Key,
                TotalSpend = g.Sum(b => b.TotalAmount),
                TotalOutstanding = g.Sum(b => b.TotalAmount - b.AmountPaid),
                TotalBills = g.Count()
            })
            .ToListAsync(ct);

        var result = suppliers.Select(s =>
        {
            var dto = _mapper.Map<SupplierDto>(s);
            var stats = billStats.FirstOrDefault(b => b.SupplierId == s.Id);
            dto.TotalSpend = stats?.TotalSpend ?? 0;
            dto.TotalOutstanding = stats?.TotalOutstanding ?? 0;
            dto.TotalBills = stats?.TotalBills ?? 0;
            return dto;
        }).ToList();

        return result;
    }

    public async Task<SupplierDto> GetByIdAsync(Guid id, CancellationToken ct = default)
    {
        var userId = UserId;
        var supplier = await _db.Suppliers.AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == id && s.UserId == userId && !s.IsDeleted, ct)
            ?? throw new NotFoundException("Supplier not found.");

        var dto = _mapper.Map<SupplierDto>(supplier);

        var billsQuery = _db.Bills.AsNoTracking()
            .Where(b => b.UserId == userId && !b.IsDeleted && b.SupplierId == id);

        var stats = await billsQuery
            .GroupBy(b => 1)
            .Select(g => new
            {
                TotalSpend = g.Sum(b => b.TotalAmount),
                TotalOutstanding = g.Sum(b => b.TotalAmount - b.AmountPaid),
                TotalBills = g.Count()
            })
            .FirstOrDefaultAsync(ct);

        if (stats != null)
        {
            dto.TotalSpend = stats.TotalSpend;
            dto.TotalOutstanding = stats.TotalOutstanding;
            dto.TotalBills = stats.TotalBills;
        }

        var recentBills = await billsQuery
            .OrderByDescending(b => b.BillDate)
            .Take(10)
            .ToListAsync(ct);
        dto.RecentBills = recentBills.Select(b => new BillListItemDto
        {
            Id = b.Id,
            SupplierId = b.SupplierId,
            SupplierName = supplier.Name,
            BillNumber = b.BillNumber,
            BillDate = b.BillDate,
            DueDate = b.DueDate,
            TotalAmount = b.TotalAmount,
            AmountPaid = b.AmountPaid,
            AmountDue = b.TotalAmount - b.AmountPaid,
            PaymentStatus = b.PaymentStatus
        }).ToList();

        return dto;
    }

    public async Task<SupplierDto> CreateAsync(CreateSupplierDto dto, CancellationToken ct = default)
    {
        var userId = UserId;
        var supplier = _mapper.Map<Supplier>(dto);
        supplier.UserId = userId;
        _db.Suppliers.Add(supplier);
        await _db.SaveChangesAsync(ct);
        InvalidateUserAggregates(userId);
        return _mapper.Map<SupplierDto>(supplier);
    }

    public async Task<SupplierDto> UpdateAsync(Guid id, UpdateSupplierDto dto, CancellationToken ct = default)
    {
        var userId = UserId;
        var supplier = await _db.Suppliers
            .FirstOrDefaultAsync(s => s.Id == id && s.UserId == userId && !s.IsDeleted, ct)
            ?? throw new NotFoundException("Supplier not found.");

        supplier.Name = dto.Name;
        supplier.ContactPerson = dto.ContactPerson;
        supplier.PhoneNumber = dto.PhoneNumber;
        supplier.Email = dto.Email;
        supplier.Address = dto.Address;
        supplier.GstNumber = dto.GstNumber;
        supplier.Category = dto.Category;
        supplier.Notes = dto.Notes;
        supplier.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        InvalidateUserAggregates(userId);
        return _mapper.Map<SupplierDto>(supplier);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct = default)
    {
        var userId = UserId;
        var supplier = await _db.Suppliers
            .FirstOrDefaultAsync(s => s.Id == id && s.UserId == userId && !s.IsDeleted, ct)
            ?? throw new NotFoundException("Supplier not found.");

        var hasOpenBills = await _db.Bills
            .AnyAsync(b => b.SupplierId == id && !b.IsDeleted && b.PaymentStatus != PaymentStatus.Paid, ct);
        if (hasOpenBills)
            throw new AppException("Cannot delete supplier with pending bills.", 409);

        supplier.IsDeleted = true;
        supplier.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        InvalidateUserAggregates(userId);
    }
}
