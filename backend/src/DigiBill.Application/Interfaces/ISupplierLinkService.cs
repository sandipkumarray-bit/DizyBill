using DigiBill.Application.DTOs.SupplierLink;

namespace DigiBill.Application.Interfaces;

public interface ISupplierLinkService
{
    Task<List<SearchShopkeeperDto>> SearchShopkeepersAsync(string query, CancellationToken ct = default);
    Task<SupplierLinkDto> RequestLinkAsync(RequestLinkDto dto, CancellationToken ct = default);
    Task<SupplierLinkDto> RespondAsync(Guid linkId, RespondLinkDto dto, CancellationToken ct = default);
    Task RevokeAsync(Guid linkId, CancellationToken ct = default);
    Task<List<SupplierLinkDto>> GetMyLinksAsync(CancellationToken ct = default);
}
