using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Sale;

namespace DigiBill.Application.Interfaces;

public interface ISaleService
{
    Task<PagedResult<SaleListItemDto>> GetAllAsync(int page, int pageSize, string? search, DateTime? from, DateTime? to, CancellationToken ct = default);
    Task<SaleDto> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<SaleDto> CreateAsync(CreateSaleDto dto, CancellationToken ct = default);
    Task DeleteAsync(Guid id, CancellationToken ct = default);
}
