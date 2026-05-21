using DigiBill.Application.DTOs.Dashboard;

namespace DigiBill.Application.Interfaces;

public interface IDashboardService
{
    Task<DashboardSummaryDto> GetSummaryAsync(CancellationToken ct = default);
    Task<List<MonthlyExpenditureDto>> GetMonthlyTrendAsync(int months, CancellationToken ct = default);
    Task<List<SupplierSpendDto>> GetSupplierSpendAsync(int top, CancellationToken ct = default);
    Task<List<ProductSpendDto>> GetProductSpendAsync(int top, CancellationToken ct = default);
    Task<List<UpcomingDueDto>> GetUpcomingDuesAsync(int days, CancellationToken ct = default);
}
