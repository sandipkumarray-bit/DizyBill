using System.Globalization;
using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Dashboard;
using DigiBill.Application.Interfaces;
using DigiBill.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace DigiBill.Application.Services;

public class DashboardService : IDashboardService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly ICacheInvalidator _cache;

    private static readonly TimeSpan SummaryTtl = TimeSpan.FromMinutes(2);

    public DashboardService(IApplicationDbContext db, ICurrentUserService currentUser, ICacheInvalidator cache)
    {
        _db = db;
        _currentUser = currentUser;
        _cache = cache;
    }

    private Guid UserId => _currentUser.UserId ?? throw new UnauthorizedException();
    private string Tag => ICacheInvalidator.UserTag(UserId, "dashboard");

    public async Task<DashboardSummaryDto> GetSummaryAsync(CancellationToken ct = default)
    {
        var userId = UserId;
        var cached = await _cache.GetOrCreateAsync(Tag, $"dash:summary:{userId:N}",
            () => ComputeSummaryAsync(userId, ct), SummaryTtl);
        return cached!;
    }

    private async Task<DashboardSummaryDto> ComputeSummaryAsync(Guid userId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var startOfMonth = new DateTime(now.Year, now.Month, 1);
        var startOfYear = new DateTime(now.Year, 1, 1);

        var bills = _db.Bills.AsNoTracking().Where(b => b.UserId == userId && !b.IsDeleted);

        var totalMonthly = await bills
            .Where(b => b.BillDate >= startOfMonth)
            .SumAsync(b => (decimal?)b.TotalAmount, ct) ?? 0;

        var totalYearly = await bills
            .Where(b => b.BillDate >= startOfYear)
            .SumAsync(b => (decimal?)b.TotalAmount, ct) ?? 0;

        var totalPending = await bills
            .SumAsync(b => (decimal?)(b.TotalAmount - b.AmountPaid), ct) ?? 0;

        var totalPaid = await bills.SumAsync(b => (decimal?)b.AmountPaid, ct) ?? 0;
        var totalBills = await bills.CountAsync(ct);
        var totalSuppliers = await _db.Suppliers.AsNoTracking()
            .CountAsync(s => s.UserId == userId && !s.IsDeleted, ct);

        var pendingBills = await bills.CountAsync(b => b.PaymentStatus != PaymentStatus.Paid, ct);
        var today = now.Date;
        var overdueBills = await bills.CountAsync(b =>
            b.PaymentStatus != PaymentStatus.Paid &&
            b.DueDate != null &&
            b.DueDate < today, ct);

        return new DashboardSummaryDto
        {
            CurrentMonthSpend = totalMonthly,
            TotalYearlyExpenditure = totalYearly,
            TotalOutstanding = totalPending,
            TotalPaidAmount = totalPaid,
            TotalBills = totalBills,
            TotalSuppliers = totalSuppliers,
            PendingBillsCount = pendingBills,
            OverdueBillsCount = overdueBills,
            MonthlyTrend = await GetMonthlyTrendAsync(6, ct),
            TopSuppliers = await GetSupplierSpendAsync(5, ct),
            TopProducts = await GetProductSpendAsync(5, ct),
            UpcomingDues = await GetUpcomingDuesAsync(7, ct)
        };
    }

    public async Task<List<MonthlyExpenditureDto>> GetMonthlyTrendAsync(int months, CancellationToken ct = default)
    {
        var userId = UserId;
        months = Math.Clamp(months, 1, 24);
        var now = DateTime.UtcNow;
        var start = new DateTime(now.Year, now.Month, 1).AddMonths(-(months - 1));

        var raw = await _db.Bills.AsNoTracking()
            .Where(b => b.UserId == userId && !b.IsDeleted && b.BillDate >= start)
            .GroupBy(b => new { b.BillDate.Year, b.BillDate.Month })
            .Select(g => new
            {
                g.Key.Year,
                g.Key.Month,
                Total = g.Sum(b => b.TotalAmount)
            })
            .ToListAsync(ct);

        var result = new List<MonthlyExpenditureDto>();
        for (int i = 0; i < months; i++)
        {
            var d = start.AddMonths(i);
            var existing = raw.FirstOrDefault(x => x.Year == d.Year && x.Month == d.Month);
            result.Add(new MonthlyExpenditureDto
            {
                Year = d.Year,
                Month = d.Month,
                Label = CultureInfo.InvariantCulture.DateTimeFormat.GetAbbreviatedMonthName(d.Month) + " " + d.Year,
                Total = existing?.Total ?? 0
            });
        }
        return result;
    }

    public async Task<List<SupplierSpendDto>> GetSupplierSpendAsync(int top, CancellationToken ct = default)
    {
        var userId = UserId;
        top = Math.Clamp(top, 1, 50);

        return await _db.Bills.AsNoTracking()
            .Include(b => b.Supplier)
            .Where(b => b.UserId == userId && !b.IsDeleted)
            .GroupBy(b => new { b.SupplierId, SupplierName = b.Supplier!.Name })
            .Select(g => new SupplierSpendDto
            {
                SupplierId = g.Key.SupplierId,
                Name = g.Key.SupplierName,
                TotalSpend = g.Sum(b => b.TotalAmount),
                AmountDue = g.Sum(b => b.TotalAmount - b.AmountPaid),
                BillCount = g.Count()
            })
            .OrderByDescending(x => x.TotalSpend)
            .Take(top)
            .ToListAsync(ct);
    }

    public async Task<List<ProductSpendDto>> GetProductSpendAsync(int top, CancellationToken ct = default)
    {
        var userId = UserId;
        top = Math.Clamp(top, 1, 50);

        return await _db.BillItems.AsNoTracking()
            .Where(i => i.Bill!.UserId == userId && !i.Bill.IsDeleted)
            .GroupBy(i => i.ProductName)
            .Select(g => new ProductSpendDto
            {
                ProductName = g.Key,
                TotalQuantity = g.Sum(i => i.Quantity),
                TotalSpend = g.Sum(i => i.TotalPrice),
                PurchaseCount = g.Count()
            })
            .OrderByDescending(x => x.TotalSpend)
            .Take(top)
            .ToListAsync(ct);
    }

    public async Task<List<UpcomingDueDto>> GetUpcomingDuesAsync(int days, CancellationToken ct = default)
    {
        var userId = UserId;
        days = Math.Clamp(days, 1, 90);
        var today = DateTime.UtcNow.Date;
        var until = today.AddDays(days);

        var bills = await _db.Bills.AsNoTracking()
            .Include(b => b.Supplier)
            .Where(b => b.UserId == userId && !b.IsDeleted
                && b.PaymentStatus != PaymentStatus.Paid
                && b.DueDate != null
                && b.DueDate <= until)
            .OrderBy(b => b.DueDate)
            .Take(20)
            .ToListAsync(ct);

        return bills.Select(b => new UpcomingDueDto
        {
            Id = b.Id,
            BillNumber = b.BillNumber,
            SupplierId = b.SupplierId,
            SupplierName = b.Supplier?.Name ?? "",
            DueDate = b.DueDate!.Value,
            AmountDue = b.TotalAmount - b.AmountPaid,
            DaysUntilDue = (int)(b.DueDate!.Value.Date - today).TotalDays,
            PaymentStatus = b.PaymentStatus
        }).ToList();
    }
}
