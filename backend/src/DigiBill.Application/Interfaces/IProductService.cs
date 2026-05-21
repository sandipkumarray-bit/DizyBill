using DigiBill.Application.DTOs.Product;

namespace DigiBill.Application.Interfaces;

public interface IProductService
{
    Task<List<ProductDto>> GetAllAsync(string? search, string? category, CancellationToken ct = default);
    Task<ProductDto> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<ProductDto> CreateAsync(CreateProductDto dto, CancellationToken ct = default);
    Task<ProductDto> UpdateAsync(Guid id, UpdateProductDto dto, CancellationToken ct = default);
    Task DeleteAsync(Guid id, CancellationToken ct = default);
    Task<ProductDto> AdjustStockAsync(Guid id, StockAdjustmentDto dto, CancellationToken ct = default);
    Task<List<ProductDto>> GetLowStockAsync(CancellationToken ct = default);
    Task<List<string>> GetCategoriesAsync(CancellationToken ct = default);
}
