using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Bill;
using DigiBill.Domain.Enums;

namespace DigiBill.Application.Interfaces;

public interface IBillService
{
    Task<PagedResult<BillListItemDto>> GetAllAsync(
        int page,
        int pageSize,
        string? search,
        Guid? supplierId,
        PaymentStatus? status,
        DateTime? from,
        DateTime? to,
        CancellationToken ct = default);

    Task<BillDto> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<BillDto> CreateAsync(CreateBillDto dto, CancellationToken ct = default);
    Task<BillDto> UpdateAsync(Guid id, UpdateBillDto dto, CancellationToken ct = default);
    Task DeleteAsync(Guid id, CancellationToken ct = default);
}
