using DigiBill.Application.DTOs.Reports;

namespace DigiBill.Application.Interfaces;

public interface IReportsService
{
    Task<GstMonthlyReportDto> GetGstMonthlyReportAsync(int year, int month, CancellationToken ct = default);
}
