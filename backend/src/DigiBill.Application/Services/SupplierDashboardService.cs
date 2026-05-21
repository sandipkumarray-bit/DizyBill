using System.Globalization;
using DigiBill.Application.Common;
using DigiBill.Application.DTOs.SupplierDashboard;
using DigiBill.Application.Interfaces;
using DigiBill.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace DigiBill.Application.Services;

public class SupplierDashboardService : ISupplierDashboardService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly ICacheInvalidator _cache;

    private static readonly TimeSpan SummaryTtl = TimeSpan.FromMinutes(2);

    public SupplierDashboardService(IApplicationDbContext db, ICurrentUserService currentUser, ICacheInvalidator cache)
    {
        _db = db;
        _currentUser = currentUser;
        _cache = cache;
    }

    private Guid UserId => _currentUser.UserId ?? throw new UnauthorizedException();
    private string Tag => ICacheInvalidator.UserTag(UserId, "supplier-dashboard");

    public async Task<SupplierDashboardSummaryDto> GetSummaryAsync(CancellationToken ct = default)
    {
        var cached = await _cache.GetOrCreateAsync(Tag, $"supdash:summary:{UserId:N}",
            () => ComputeSummaryAsync(ct), SummaryTtl);
        return cached!;
    }

    private async Task<SupplierDashboardSummaryDto> ComputeSummaryAsync(CancellationToken ct)
    {
        var supplierUserId = UserId;
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == supplierUserId, ct)
            ?? throw new UnauthorizedException();
        if (user.Role != UserRole.Supplier)
            throw new AppException("Supplier-only dashboard.", 403);

        var now = DateTime.UtcNow;
        var startOfMonth = new DateTime(now.Year, now.Month, 1);

        var links = _db.SupplierLinks.AsNoTracking().Where(l => l.SupplierUserId == supplierUserId && !l.IsDeleted);
        var linkedShopkeepers = await links.CountAsync(l => l.Status == SupplierLinkStatus.Active, ct);
        var pendingRequests = await links.CountAsync(l => l.Status == SupplierLinkStatus.Pending, ct);

        var bills = _db.Bills.AsNoTracking()
            .Where(b => b.CreatedBySupplierUserId == supplierUserId && b.IsDigital && !b.IsDeleted);
        var totalInvoiced = await bills.SumAsync(b => (decimal?)b.TotalAmount, ct) ?? 0;
        var totalCollected = await bills.SumAsync(b => (decimal?)b.AmountPaid, ct) ?? 0;
        var invoicesSent = await bills.CountAsync(ct);
        var invoicesThisMonth = await bills.CountAsync(b => b.BillDate >= startOfMonth, ct);
        var thisMonthInvoiced = await bills.Where(b => b.BillDate >= startOfMonth)
            .SumAsync(b => (decimal?)b.TotalAmount, ct) ?? 0;

        // On-time rate: paid bills (PaymentStatus.Paid) whose AmountPaid >= TotalAmount AND any payment was on/before DueDate
        var paidBills = await bills.Where(b => b.PaymentStatus == PaymentStatus.Paid && b.DueDate != null)
            .Select(b => new { b.Id, b.DueDate })
            .ToListAsync(ct);
        decimal onTimeRate = 0;
        if (paidBills.Count > 0)
        {
            var billIds = paidBills.Select(b => b.Id).ToList();
            var lastPayments = await _db.Payments.AsNoTracking()
                .Where(p => billIds.Contains(p.BillId) && p.IsVerified)
                .GroupBy(p => p.BillId)
                .Select(g => new { BillId = g.Key, LastPaid = g.Max(x => x.PaymentDate) })
                .ToListAsync(ct);
            var onTime = paidBills.Count(b =>
            {
                var lp = lastPayments.FirstOrDefault(x => x.BillId == b.Id);
                return lp != null && lp.LastPaid.Date <= b.DueDate!.Value.Date;
            });
            onTimeRate = (decimal)onTime / paidBills.Count;
        }

        // Top shopkeepers
        var topGroups = await bills
            .GroupBy(b => b.UserId)
            .Select(g => new
            {
                ShopkeeperUserId = g.Key,
                InvoiceCount = g.Count(),
                TotalInvoiced = g.Sum(x => x.TotalAmount),
                TotalCollected = g.Sum(x => x.AmountPaid)
            })
            .OrderByDescending(x => x.TotalInvoiced)
            .Take(5)
            .ToListAsync(ct);

        var topShopkeeperIds = topGroups.Select(t => t.ShopkeeperUserId).ToList();
        var shopNames = await _db.Users.AsNoTracking()
            .Where(u => topShopkeeperIds.Contains(u.Id))
            .Select(u => new { u.Id, u.ShopName })
            .ToDictionaryAsync(u => u.Id, u => u.ShopName, ct);

        var topShopkeepers = topGroups.Select(t => new SupplierTopShopkeeperDto
        {
            ShopkeeperUserId = t.ShopkeeperUserId,
            ShopName = shopNames.TryGetValue(t.ShopkeeperUserId, out var n) ? n : "",
            InvoiceCount = t.InvoiceCount,
            TotalInvoiced = t.TotalInvoiced,
            TotalCollected = t.TotalCollected,
            Outstanding = t.TotalInvoiced - t.TotalCollected
        }).ToList();

        // Monthly trend (last 6 months)
        var months = 6;
        var start = new DateTime(now.Year, now.Month, 1).AddMonths(-(months - 1));
        var raw = await bills.Where(b => b.BillDate >= start)
            .GroupBy(b => new { b.BillDate.Year, b.BillDate.Month })
            .Select(g => new
            {
                g.Key.Year,
                g.Key.Month,
                Invoiced = g.Sum(b => b.TotalAmount),
                Collected = g.Sum(b => b.AmountPaid)
            }).ToListAsync(ct);

        var trend = new List<SupplierMonthlyDto>();
        for (int i = 0; i < months; i++)
        {
            var d = start.AddMonths(i);
            var ex = raw.FirstOrDefault(x => x.Year == d.Year && x.Month == d.Month);
            trend.Add(new SupplierMonthlyDto
            {
                Year = d.Year,
                Month = d.Month,
                Label = CultureInfo.InvariantCulture.DateTimeFormat.GetAbbreviatedMonthName(d.Month) + " " + d.Year,
                Invoiced = ex?.Invoiced ?? 0,
                Collected = ex?.Collected ?? 0
            });
        }

        return new SupplierDashboardSummaryDto
        {
            LinkedShopkeepers = linkedShopkeepers,
            PendingLinkRequests = pendingRequests,
            InvoicesSent = invoicesSent,
            TotalInvoiced = totalInvoiced,
            TotalCollected = totalCollected,
            TotalOutstanding = totalInvoiced - totalCollected,
            InvoicesThisMonth = invoicesThisMonth,
            ThisMonthInvoiced = thisMonthInvoiced,
            OnTimePaymentRate = Math.Round(onTimeRate, 2),
            TopShopkeepers = topShopkeepers,
            MonthlyTrend = trend
        };
    }
}
