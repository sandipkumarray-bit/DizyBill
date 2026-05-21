using DigiBill.Application.DTOs.Supplier;

namespace DigiBill.Application.Interfaces;

public interface ISupplierService
{
    Task<List<SupplierDto>> GetAllAsync(string? search, CancellationToken ct = default);
    Task<SupplierDto> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<SupplierDto> CreateAsync(CreateSupplierDto dto, CancellationToken ct = default);
    Task<SupplierDto> UpdateAsync(Guid id, UpdateSupplierDto dto, CancellationToken ct = default);
    Task DeleteAsync(Guid id, CancellationToken ct = default);
}
