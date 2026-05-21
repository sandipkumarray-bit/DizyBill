using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Bill;
using DigiBill.Application.DTOs.DigitalInvoice;

namespace DigiBill.Application.Interfaces;

public interface IDigitalInvoiceService
{
    Task<BillDto> CreateAsync(CreateDigitalInvoiceDto dto, CancellationToken ct = default);
    Task<PagedResult<DigitalInvoiceListItemDto>> GetSentAsync(int page, int pageSize, string? search, CancellationToken ct = default);
    Task<BillDto> GetByIdAsync(Guid id, CancellationToken ct = default);
}
