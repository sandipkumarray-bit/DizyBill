using DigiBill.Application.DTOs.SupplierDashboard;

namespace DigiBill.Application.Interfaces;

public interface ISupplierDashboardService
{
    Task<SupplierDashboardSummaryDto> GetSummaryAsync(CancellationToken ct = default);
}
