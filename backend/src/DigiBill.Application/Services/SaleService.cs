using AutoMapper;
using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Sale;
using DigiBill.Application.Interfaces;
using DigiBill.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace DigiBill.Application.Services;

public class SaleService : ISaleService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly IMapper _mapper;
    private readonly ICacheInvalidator _cache;

    public SaleService(IApplicationDbContext db, ICurrentUserService currentUser, IMapper mapper, ICacheInvalidator cache)
    {
        _db = db;
        _currentUser = currentUser;
        _mapper = mapper;
        _cache = cache;
    }

    private Guid UserId => _currentUser.UserId ?? throw new UnauthorizedException();

    private void InvalidateUserAggregates(Guid userId) =>
        _cache.Invalidate(ICacheInvalidator.UserTag(userId, "predictions"));

    public async Task<PagedResult<SaleListItemDto>> GetAllAsync(
        int page, int pageSize, string? search, DateTime? from, DateTime? to, CancellationToken ct = default)
    {
        var userId = UserId;
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = _db.Sales.AsNoTracking()
            .Where(s => s.UserId == userId && !s.IsDeleted);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(s =>
                s.SaleNumber.ToLower().Contains(term) ||
                (s.CustomerName != null && s.CustomerName.ToLower().Contains(term)) ||
                (s.CustomerPhone != null && s.CustomerPhone.Contains(term)));
        }
        if (from.HasValue) query = query.Where(s => s.SaleDate >= from.Value);
        if (to.HasValue) query = query.Where(s => s.SaleDate <= to.Value);

        var total = await query.CountAsync(ct);

        var items = await query
            .OrderByDescending(s => s.SaleDate)
            .ThenByDescending(s => s.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(s => new SaleListItemDto
            {
                Id = s.Id,
                SaleNumber = s.SaleNumber,
                SaleDate = s.SaleDate,
                CustomerName = s.CustomerName,
                TotalAmount = s.TotalAmount,
                PaymentMethod = s.PaymentMethod,
                ItemCount = s.Items.Count(i => !i.IsDeleted)
            })
            .ToListAsync(ct);

        return new PagedResult<SaleListItemDto>
        {
            Items = items,
            TotalCount = total,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<SaleDto> GetByIdAsync(Guid id, CancellationToken ct = default)
    {
        var userId = UserId;
        var sale = await _db.Sales.AsNoTracking()
            .Include(s => s.Items)
            .AsSplitQuery()
            .FirstOrDefaultAsync(s => s.Id == id && s.UserId == userId && !s.IsDeleted, ct)
            ?? throw new NotFoundException("Sale not found.");

        return _mapper.Map<SaleDto>(sale);
    }

    public async Task<SaleDto> CreateAsync(CreateSaleDto dto, CancellationToken ct = default)
    {
        var userId = UserId;
        if (dto.Items == null || dto.Items.Count == 0)
            throw new AppException("At least one item is required.");

        // Validate stock + decrement
        var productIds = dto.Items.Where(i => i.ProductId.HasValue).Select(i => i.ProductId!.Value).ToList();
        var products = await _db.Products
            .Where(p => p.UserId == userId && !p.IsDeleted && productIds.Contains(p.Id))
            .ToListAsync(ct);

        foreach (var item in dto.Items)
        {
            if (!item.ProductId.HasValue) continue;
            var product = products.FirstOrDefault(p => p.Id == item.ProductId.Value)
                ?? throw new NotFoundException($"Product {item.ProductId} not found.");
            if (product.StockQuantity < item.Quantity)
                throw new AppException($"Insufficient stock for '{product.Name}'. Available: {product.StockQuantity:F2}, requested: {item.Quantity:F2}.");
        }

        var saleItems = dto.Items.Select(i => new SaleItem
        {
            ProductId = i.ProductId,
            ProductName = i.ProductName.Trim(),
            Unit = i.Unit,
            Quantity = i.Quantity,
            UnitPrice = i.UnitPrice,
            TotalPrice = Math.Round(i.Quantity * i.UnitPrice, 2)
        }).ToList();

        var subTotal = saleItems.Sum(i => i.TotalPrice);
        var total = Math.Max(0, subTotal + dto.TaxAmount - dto.DiscountAmount);

        var sale = new Sale
        {
            UserId = userId,
            SaleNumber = string.IsNullOrWhiteSpace(dto.SaleNumber)
                ? GenerateSaleNumber()
                : dto.SaleNumber.Trim(),
            SaleDate = dto.SaleDate == default ? DateTime.UtcNow : dto.SaleDate,
            CustomerName = dto.CustomerName?.Trim(),
            CustomerPhone = dto.CustomerPhone?.Trim(),
            SubTotal = subTotal,
            DiscountAmount = dto.DiscountAmount,
            TaxAmount = dto.TaxAmount,
            TotalAmount = total,
            PaymentMethod = dto.PaymentMethod,
            Notes = dto.Notes,
            Items = saleItems
        };

        // Decrement product stock
        foreach (var item in dto.Items)
        {
            if (!item.ProductId.HasValue) continue;
            var product = products.First(p => p.Id == item.ProductId.Value);
            product.StockQuantity -= item.Quantity;
            product.UpdatedAt = DateTime.UtcNow;
        }

        _db.Sales.Add(sale);
        await _db.SaveChangesAsync(ct);
        InvalidateUserAggregates(userId);

        return await GetByIdAsync(sale.Id, ct);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct = default)
    {
        var userId = UserId;
        var sale = await _db.Sales
            .Include(s => s.Items)
            .FirstOrDefaultAsync(s => s.Id == id && s.UserId == userId && !s.IsDeleted, ct)
            ?? throw new NotFoundException("Sale not found.");

        // Restore stock
        var productIds = sale.Items.Where(i => i.ProductId.HasValue).Select(i => i.ProductId!.Value).ToList();
        var products = await _db.Products
            .Where(p => p.UserId == userId && !p.IsDeleted && productIds.Contains(p.Id))
            .ToListAsync(ct);
        foreach (var item in sale.Items)
        {
            if (!item.ProductId.HasValue) continue;
            var product = products.FirstOrDefault(p => p.Id == item.ProductId.Value);
            if (product != null)
            {
                product.StockQuantity += item.Quantity;
                product.UpdatedAt = DateTime.UtcNow;
            }
        }

        sale.IsDeleted = true;
        sale.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        InvalidateUserAggregates(userId);
    }

    private static string GenerateSaleNumber() =>
        $"SALE-{DateTime.UtcNow:yyyyMMddHHmmss}-{Random.Shared.Next(100, 999)}";
}
