using System.Globalization;
using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Reports;
using DigiBill.Application.Interfaces;
using DigiBill.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace DigiBill.Application.Services;

public class ReportsService : IReportsService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly ICacheInvalidator _cache;

    private static readonly TimeSpan Ttl = TimeSpan.FromMinutes(5);

    public ReportsService(IApplicationDbContext db, ICurrentUserService currentUser, ICacheInvalidator cache)
    {
        _db = db;
        _currentUser = currentUser;
        _cache = cache;
    }

    private Guid UserId => _currentUser.UserId ?? throw new UnauthorizedException();
    private string Tag => ICacheInvalidator.UserTag(UserId, "reports");

    public async Task<GstMonthlyReportDto> GetGstMonthlyReportAsync(int year, int month, CancellationToken ct = default)
    {
        if (year < 2000 || year > 2100) throw new AppException("Year is out of range.", 400);
        if (month < 1 || month > 12)    throw new AppException("Month must be 1-12.", 400);

        var userId = UserId;
        var cacheKey = $"reports:gst:{userId:N}:{year}-{month:00}";
        var cached = await _cache.GetOrCreateAsync(Tag, cacheKey, () => ComputeAsync(userId, year, month, ct), Ttl);
        return cached!;
    }

    private async Task<GstMonthlyReportDto> ComputeAsync(Guid userId, int year, int month, CancellationToken ct)
    {
        var start = new DateTime(year, month, 1, 0, 0, 0, DateTimeKind.Utc);
        var end = start.AddMonths(1);

        // Pull bills for the month (per-supplier roll-up is computed in memory — bill counts are bounded)
        var bills = await _db.Bills.AsNoTracking()
            .Where(b => b.UserId == userId && !b.IsDeleted && b.BillDate >= start && b.BillDate < end)
            .Select(b => new
            {
                b.Id,
                b.SupplierId,
                SupplierName = b.Supplier!.Name,
                SupplierGst = b.Supplier!.GstNumber,
                b.TotalAmount,
                b.TaxAmount,
                b.AmountPaid,
                b.PaymentStatus,
            })
            .ToListAsync(ct);

        var report = new GstMonthlyReportDto
        {
            Year = year,
            Month = month,
            MonthLabel = CultureInfo.InvariantCulture.DateTimeFormat.GetMonthName(month) + " " + year,
            BillCount = bills.Count,
            TotalGrossAmount = bills.Sum(b => b.TotalAmount),
            TotalTaxAmount = bills.Sum(b => b.TaxAmount),
            TotalTaxableValue = bills.Sum(b => b.TotalAmount - b.TaxAmount),
            PaidBillCount = bills.Count(b => b.PaymentStatus == PaymentStatus.Paid),
            UnpaidBillCount = bills.Count(b => b.PaymentStatus != PaymentStatus.Paid),
        };
        report.TotalBills = report.BillCount;

        report.SupplierBreakdown = bills
            .GroupBy(b => new { b.SupplierId, b.SupplierName, b.SupplierGst })
            .Select(g => new GstSupplierBreakdownDto
            {
                SupplierId = g.Key.SupplierId,
                SupplierName = g.Key.SupplierName,
                GstNumber = g.Key.SupplierGst,
                BillCount = g.Count(),
                TaxableValue = g.Sum(x => x.TotalAmount - x.TaxAmount),
                TaxAmount = g.Sum(x => x.TaxAmount),
                GrossAmount = g.Sum(x => x.TotalAmount),
            })
            .OrderByDescending(s => s.GrossAmount)
            .ToList();

        return report;
    }
}
