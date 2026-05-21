using AutoMapper;
using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Product;
using DigiBill.Application.Interfaces;
using DigiBill.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace DigiBill.Application.Services;

public class ProductService : IProductService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly IMapper _mapper;
    private readonly ICacheInvalidator _cache;

    public ProductService(IApplicationDbContext db, ICurrentUserService currentUser, IMapper mapper, ICacheInvalidator cache)
    {
        _db = db;
        _currentUser = currentUser;
        _mapper = mapper;
        _cache = cache;
    }

    private Guid UserId => _currentUser.UserId ?? throw new UnauthorizedException();

    private void InvalidateUserAggregates(Guid userId) =>
        _cache.Invalidate(ICacheInvalidator.UserTag(userId, "predictions"));

    public async Task<List<ProductDto>> GetAllAsync(string? search, string? category, CancellationToken ct = default)
    {
        var userId = UserId;
        var query = _db.Products.AsNoTracking().Where(p => p.UserId == userId && !p.IsDeleted);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(p =>
                p.Name.ToLower().Contains(term) ||
                (p.Sku != null && p.Sku.ToLower().Contains(term)) ||
                (p.Category != null && p.Category.ToLower().Contains(term)));
        }
        if (!string.IsNullOrWhiteSpace(category))
            query = query.Where(p => p.Category == category);

        var items = await query.OrderBy(p => p.Name).ToListAsync(ct);
        return _mapper.Map<List<ProductDto>>(items);
    }

    public async Task<ProductDto> GetByIdAsync(Guid id, CancellationToken ct = default)
    {
        var userId = UserId;
        var p = await _db.Products.AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId && !x.IsDeleted, ct)
            ?? throw new NotFoundException("Product not found.");
        return _mapper.Map<ProductDto>(p);
    }

    public async Task<ProductDto> CreateAsync(CreateProductDto dto, CancellationToken ct = default)
    {
        var userId = UserId;
        var product = new Product
        {
            UserId = userId,
            Name = dto.Name.Trim(),
            Sku = dto.Sku?.Trim(),
            Category = dto.Category?.Trim(),
            Unit = dto.Unit?.Trim(),
            StockQuantity = dto.StockQuantity,
            ReorderLevel = dto.ReorderLevel,
            LastPurchasePrice = dto.LastPurchasePrice,
            SellingPrice = dto.SellingPrice
        };
        _db.Products.Add(product);
        await _db.SaveChangesAsync(ct);
        InvalidateUserAggregates(userId);
        return _mapper.Map<ProductDto>(product);
    }

    public async Task<ProductDto> UpdateAsync(Guid id, UpdateProductDto dto, CancellationToken ct = default)
    {
        var userId = UserId;
        var p = await _db.Products
            .FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId && !x.IsDeleted, ct)
            ?? throw new NotFoundException("Product not found.");

        p.Name = dto.Name.Trim();
        p.Sku = dto.Sku?.Trim();
        p.Category = dto.Category?.Trim();
        p.Unit = dto.Unit?.Trim();
        p.StockQuantity = dto.StockQuantity;
        p.ReorderLevel = dto.ReorderLevel;
        p.LastPurchasePrice = dto.LastPurchasePrice;
        p.SellingPrice = dto.SellingPrice;
        p.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        InvalidateUserAggregates(userId);
        return _mapper.Map<ProductDto>(p);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct = default)
    {
        var userId = UserId;
        var p = await _db.Products
            .FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId && !x.IsDeleted, ct)
            ?? throw new NotFoundException("Product not found.");
        p.IsDeleted = true;
        p.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        InvalidateUserAggregates(userId);
    }

    public async Task<ProductDto> AdjustStockAsync(Guid id, StockAdjustmentDto dto, CancellationToken ct = default)
    {
        var userId = UserId;
        var p = await _db.Products
            .FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId && !x.IsDeleted, ct)
            ?? throw new NotFoundException("Product not found.");

        var newQty = p.StockQuantity + dto.Quantity;
        if (newQty < 0)
            throw new AppException($"Stock cannot go negative. Current: {p.StockQuantity:F2}, adjustment: {dto.Quantity:F2}.");

        p.StockQuantity = newQty;
        p.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        InvalidateUserAggregates(userId);
        return _mapper.Map<ProductDto>(p);
    }

    public async Task<List<ProductDto>> GetLowStockAsync(CancellationToken ct = default)
    {
        var userId = UserId;
        var items = await _db.Products.AsNoTracking()
            .Where(p => p.UserId == userId && !p.IsDeleted
                && p.ReorderLevel > 0 && p.StockQuantity <= p.ReorderLevel)
            .OrderBy(p => p.StockQuantity)
            .ToListAsync(ct);
        return _mapper.Map<List<ProductDto>>(items);
    }

    public async Task<List<string>> GetCategoriesAsync(CancellationToken ct = default)
    {
        var userId = UserId;
        return await _db.Products.AsNoTracking()
            .Where(p => p.UserId == userId && !p.IsDeleted && p.Category != null)
            .Select(p => p.Category!)
            .Distinct()
            .OrderBy(c => c)
            .ToListAsync(ct);
    }
}
