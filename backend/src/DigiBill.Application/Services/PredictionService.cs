using System.Globalization;
using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Prediction;
using DigiBill.Application.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace DigiBill.Application.Services;

public class PredictionService : IPredictionService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly IPredictionClient _client;
    private readonly ICacheInvalidator _cache;

    private static readonly TimeSpan CacheTtl = TimeSpan.FromMinutes(10);

    public PredictionService(IApplicationDbContext db, ICurrentUserService currentUser, IPredictionClient client, ICacheInvalidator cache)
    {
        _db = db;
        _currentUser = currentUser;
        _client = client;
        _cache = cache;
    }

    private Guid UserId => _currentUser.UserId ?? throw new UnauthorizedException();

    private string Tag => ICacheInvalidator.UserTag(UserId, "predictions");

    private async Task<T> CachedAsync<T>(string key, Func<Task<T>> producer) where T : class
    {
        var v = await _cache.GetOrCreateAsync(Tag, $"pred:{UserId:N}:{key}", producer, CacheTtl);
        return v!;
    }

    public Task<MonthlyForecastDto> GetMonthlyForecastAsync(int horizon, int historyMonths, CancellationToken ct = default)
    {
        horizon = Math.Clamp(horizon, 1, 12);
        historyMonths = Math.Clamp(historyMonths, 3, 36);
        return CachedAsync($"forecast:{horizon}:{historyMonths}", () => ComputeMonthlyForecastAsync(horizon, historyMonths, ct));
    }

    private async Task<MonthlyForecastDto> ComputeMonthlyForecastAsync(int horizon, int historyMonths, CancellationToken ct)
    {
        var userId = UserId;
        var now = DateTime.UtcNow;
        var start = new DateTime(now.Year, now.Month, 1).AddMonths(-(historyMonths - 1));

        var raw = await _db.Bills.AsNoTracking()
            .Where(b => b.UserId == userId && !b.IsDeleted && b.BillDate >= start)
            .GroupBy(b => new { b.BillDate.Year, b.BillDate.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Total = g.Sum(b => b.TotalAmount) })
            .ToListAsync(ct);

        var history = new List<MonthlyForecastPointDto>();
        var historyPayload = new List<MonthHistoryPoint>();
        for (int i = 0; i < historyMonths; i++)
        {
            var d = start.AddMonths(i);
            var ex = raw.FirstOrDefault(x => x.Year == d.Year && x.Month == d.Month);
            var total = ex?.Total ?? 0;
            history.Add(new MonthlyForecastPointDto
            {
                Year = d.Year,
                Month = d.Month,
                Label = LabelOf(d),
                Total = total,
                LowerBound = total,
                UpperBound = total,
                IsForecast = false
            });
            historyPayload.Add(new MonthHistoryPoint(d.Year, d.Month, total));
        }

        var pyResult = await _client.MonthlyForecastAsync(historyPayload, horizon, ct);
        List<MonthlyForecastPointDto> forecast;
        if (pyResult.Count == 0)
        {
            forecast = BuildFallbackForecast(history, horizon);
        }
        else
        {
            forecast = pyResult.Select(p => new MonthlyForecastPointDto
            {
                Year = p.Year,
                Month = p.Month,
                Label = LabelOf(new DateTime(p.Year, p.Month, 1)),
                Total = Math.Round(p.Total, 2),
                LowerBound = Math.Round(p.LowerBound, 2),
                UpperBound = Math.Round(p.UpperBound, 2),
                IsForecast = true
            }).ToList();
        }

        return new MonthlyForecastDto { History = history, Forecast = forecast };
    }

    public Task<List<ReorderSuggestionDto>> GetReorderSuggestionsAsync(CancellationToken ct = default) =>
        CachedAsync("reorder", () => ComputeReorderAsync(ct));

    private async Task<List<ReorderSuggestionDto>> ComputeReorderAsync(CancellationToken ct)
    {
        var userId = UserId;
        var products = await _db.Products.AsNoTracking()
            .Where(p => p.UserId == userId && !p.IsDeleted)
            .ToListAsync(ct);
        if (products.Count == 0) return new();

        // Compute avg daily sales over last 30 days
        var since = DateTime.UtcNow.AddDays(-30);
        var sales = await _db.SaleItems.AsNoTracking()
            .Where(i => i.Sale!.UserId == userId && !i.Sale.IsDeleted && i.Sale.SaleDate >= since && i.ProductId != null)
            .GroupBy(i => i.ProductId!.Value)
            .Select(g => new { ProductId = g.Key, Qty = g.Sum(x => x.Quantity) })
            .ToListAsync(ct);

        const int leadTimeDays = 7;
        var payload = products.Select(p =>
        {
            var sold = sales.FirstOrDefault(s => s.ProductId == p.Id);
            var avgDaily = (sold?.Qty ?? 0m) / 30m;
            return new ReorderInputProduct(p.Id, p.Name, p.StockQuantity, avgDaily, leadTimeDays);
        }).ToList();

        var pyResult = await _client.ReorderSuggestionsAsync(payload, ct);
        Dictionary<Guid, (decimal qty, int? days)> map;
        if (pyResult.Count == 0)
        {
            map = payload
                .Where(p => p.AvgDailySales > 0 && p.Stock <= (p.AvgDailySales * leadTimeDays * 2))
                .ToDictionary(p => p.Id, p =>
                {
                    var target = (p.AvgDailySales * leadTimeDays * 2) - p.Stock;
                    var days = p.AvgDailySales > 0 ? (int?)Math.Floor((double)(p.Stock / p.AvgDailySales)) : null;
                    return (Math.Max(0, Math.Round(target, 2)), days);
                });
        }
        else
        {
            map = pyResult.ToDictionary(r => r.ProductId, r => (r.RecommendedOrderQty, r.DaysUntilStockout));
        }

        var suggestions = new List<ReorderSuggestionDto>();
        foreach (var p in payload)
        {
            if (!map.TryGetValue(p.Id, out var rec)) continue;
            if (rec.qty <= 0) continue;
            suggestions.Add(new ReorderSuggestionDto
            {
                ProductId = p.Id,
                ProductName = p.Name,
                CurrentStock = p.Stock,
                AvgDailySales = Math.Round(p.AvgDailySales, 2),
                RecommendedOrderQty = Math.Round(rec.qty, 2),
                DaysUntilStockout = rec.days
            });
        }
        return suggestions.OrderBy(s => s.DaysUntilStockout ?? int.MaxValue).ToList();
    }

    public Task<TopProductsDto> GetTopProductsAsync(CancellationToken ct = default) =>
        CachedAsync("top-products", () => ComputeTopProductsAsync(ct));

    private async Task<TopProductsDto> ComputeTopProductsAsync(CancellationToken ct)
    {
        var userId = UserId;
        var since = DateTime.UtcNow.AddMonths(-6);
        var items = await _db.BillItems.AsNoTracking()
            .Where(i => i.Bill!.UserId == userId && !i.Bill.IsDeleted && i.Bill.BillDate >= since)
            .Select(i => new { i.ProductName, i.Bill!.BillDate.Year, i.Bill.BillDate.Month, i.Quantity, i.TotalPrice })
            .ToListAsync(ct);

        if (items.Count == 0) return new();

        var payload = items.Select(i => new ProductMonthItem(i.ProductName, i.Year, i.Month, i.Quantity, i.TotalPrice)).ToList();
        var (growing, declining) = await _client.TopProductsAsync(payload, ct);

        if (growing.Count == 0 && declining.Count == 0)
        {
            // Fallback heuristic: compare last 2 months vs prior
            var grouped = items
                .GroupBy(x => x.ProductName)
                .Select(g =>
                {
                    var spend = g.Sum(x => x.TotalPrice);
                    var now = DateTime.UtcNow;
                    var recent = g.Where(x =>
                    {
                        var d = new DateTime(x.Year, x.Month, 1);
                        return d >= now.AddMonths(-2);
                    }).Sum(x => x.TotalPrice);
                    var older = spend - recent;
                    decimal growth = older > 0 ? (recent - older) / older : (recent > 0 ? 1m : 0m);
                    return new TopProductTrendDto
                    {
                        ProductName = g.Key,
                        TotalSpend = Math.Round(spend, 2),
                        RecentSpend = Math.Round(recent, 2),
                        GrowthRate = Math.Round(growth, 3)
                    };
                })
                .ToList();
            return new TopProductsDto
            {
                TopGrowing = grouped.OrderByDescending(x => x.GrowthRate).Take(5).ToList(),
                TopDeclining = grouped.OrderBy(x => x.GrowthRate).Take(5).ToList()
            };
        }

        return new TopProductsDto
        {
            TopGrowing = growing.Select(p => new TopProductTrendDto
            {
                ProductName = p.Name,
                GrowthRate = Math.Round(p.GrowthRate, 3),
                TotalSpend = Math.Round(p.TotalSpend, 2),
                RecentSpend = Math.Round(p.RecentSpend, 2)
            }).ToList(),
            TopDeclining = declining.Select(p => new TopProductTrendDto
            {
                ProductName = p.Name,
                GrowthRate = Math.Round(p.GrowthRate, 3),
                TotalSpend = Math.Round(p.TotalSpend, 2),
                RecentSpend = Math.Round(p.RecentSpend, 2)
            }).ToList()
        };
    }

    public Task<AnomaliesDto> GetAnomaliesAsync(CancellationToken ct = default) =>
        CachedAsync("anomalies", () => ComputeAnomaliesAsync(ct));

    private async Task<AnomaliesDto> ComputeAnomaliesAsync(CancellationToken ct)
    {
        var userId = UserId;
        var historyMonths = 12;
        var now = DateTime.UtcNow;
        var start = new DateTime(now.Year, now.Month, 1).AddMonths(-(historyMonths - 1));
        var raw = await _db.Bills.AsNoTracking()
            .Where(b => b.UserId == userId && !b.IsDeleted && b.BillDate >= start)
            .GroupBy(b => new { b.BillDate.Year, b.BillDate.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Total = g.Sum(b => b.TotalAmount) })
            .ToListAsync(ct);

        var history = new List<MonthHistoryPoint>();
        for (int i = 0; i < historyMonths; i++)
        {
            var d = start.AddMonths(i);
            var ex = raw.FirstOrDefault(x => x.Year == d.Year && x.Month == d.Month);
            history.Add(new MonthHistoryPoint(d.Year, d.Month, ex?.Total ?? 0));
        }

        var pyResult = await _client.AnomaliesAsync(history, ct);
        List<AnomalyDto> result;
        if (pyResult.Count == 0)
        {
            // Fallback z-score
            var values = history.Select(h => h.Total).ToList();
            var mean = values.Average();
            var variance = values.Sum(v => (v - mean) * (v - mean)) / Math.Max(1, values.Count - 1);
            var std = (decimal)Math.Sqrt((double)variance);
            result = history
                .Select(h => new AnomalyDto
                {
                    Year = h.Year,
                    Month = h.Month,
                    Label = LabelOf(new DateTime(h.Year, h.Month, 1)),
                    Total = h.Total,
                    Score = std == 0 ? 0 : Math.Round((h.Total - mean) / std, 2),
                    Direction = h.Total > mean ? "high" : "low"
                })
                .Where(a => Math.Abs(a.Score) >= 2m)
                .ToList();
        }
        else
        {
            result = pyResult.Select(a => new AnomalyDto
            {
                Year = a.Year,
                Month = a.Month,
                Label = LabelOf(new DateTime(a.Year, a.Month, 1)),
                Total = Math.Round(a.Total, 2),
                Score = Math.Round(a.Score, 2),
                Direction = a.Direction
            }).ToList();
        }
        return new AnomaliesDto { Anomalies = result };
    }

    public Task<bool> HealthAsync(CancellationToken ct = default) => _client.HealthCheckAsync(ct);

    private static string LabelOf(DateTime d) =>
        CultureInfo.InvariantCulture.DateTimeFormat.GetAbbreviatedMonthName(d.Month) + " " + d.Year;

    private static List<MonthlyForecastPointDto> BuildFallbackForecast(List<MonthlyForecastPointDto> history, int horizon)
    {
        if (history.Count == 0) return new();
        var last3 = history.Skip(Math.Max(0, history.Count - 3)).Select(h => h.Total).ToList();
        var avg = last3.Count > 0 ? last3.Average() : 0;
        var min = last3.Count > 0 ? last3.Min() : 0;
        var max = last3.Count > 0 ? last3.Max() : 0;

        var last = history[^1];
        var lastDate = new DateTime(last.Year, last.Month, 1);
        var forecast = new List<MonthlyForecastPointDto>();
        for (int i = 1; i <= horizon; i++)
        {
            var d = lastDate.AddMonths(i);
            forecast.Add(new MonthlyForecastPointDto
            {
                Year = d.Year,
                Month = d.Month,
                Label = LabelOf(d),
                Total = Math.Round(avg, 2),
                LowerBound = Math.Round(min, 2),
                UpperBound = Math.Round(max, 2),
                IsForecast = true
            });
        }
        return forecast;
    }
}
