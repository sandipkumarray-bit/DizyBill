using System.Net.Http.Json;
using System.Text.Json;
using DigiBill.Application.Interfaces;
using Microsoft.Extensions.Logging;

namespace DigiBill.Infrastructure.Services;

public class PredictionClient : IPredictionClient
{
    private readonly HttpClient _http;
    private readonly ILogger<PredictionClient> _logger;
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public PredictionClient(HttpClient http, ILogger<PredictionClient> logger)
    {
        _http = http;
        _logger = logger;
    }

    public async Task<List<ForecastResponsePoint>> MonthlyForecastAsync(IEnumerable<MonthHistoryPoint> history, int horizon, CancellationToken ct = default)
    {
        try
        {
            var body = new
            {
                history = history.Select(h => new { year = h.Year, month = h.Month, total = h.Total }),
                horizon
            };
            using var res = await _http.PostAsJsonAsync("/predict/monthly", body, JsonOpts, ct);
            if (!res.IsSuccessStatusCode)
            {
                _logger.LogWarning("ML monthly forecast returned {Status}", res.StatusCode);
                return new();
            }
            var parsed = await res.Content.ReadFromJsonAsync<ForecastResponseEnvelope>(JsonOpts, ct);
            return parsed?.Forecast?.Select(p => new ForecastResponsePoint(p.Year, p.Month, p.Total, p.LowerBound, p.UpperBound)).ToList() ?? new();
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "ML forecast call failed; returning empty.");
            return new();
        }
    }

    public async Task<List<ReorderResponseItem>> ReorderSuggestionsAsync(IEnumerable<ReorderInputProduct> products, CancellationToken ct = default)
    {
        try
        {
            var body = new
            {
                products = products.Select(p => new
                {
                    id = p.Id,
                    name = p.Name,
                    stock = p.Stock,
                    avgDailySales = p.AvgDailySales,
                    leadTimeDays = p.LeadTimeDays
                })
            };
            using var res = await _http.PostAsJsonAsync("/predict/reorder", body, JsonOpts, ct);
            if (!res.IsSuccessStatusCode) return new();
            var parsed = await res.Content.ReadFromJsonAsync<ReorderResponseEnvelope>(JsonOpts, ct);
            return parsed?.Suggestions?.Select(s => new ReorderResponseItem(s.ProductId, s.RecommendedOrderQty, s.DaysUntilStockout)).ToList() ?? new();
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "ML reorder call failed; returning empty.");
            return new();
        }
    }

    public async Task<(List<TopProductResponseItem> Growing, List<TopProductResponseItem> Declining)> TopProductsAsync(IEnumerable<ProductMonthItem> items, CancellationToken ct = default)
    {
        try
        {
            var body = new
            {
                items = items.Select(i => new
                {
                    name = i.Name,
                    year = i.Year,
                    month = i.Month,
                    quantity = i.Quantity,
                    total = i.Total
                })
            };
            using var res = await _http.PostAsJsonAsync("/predict/top-products", body, JsonOpts, ct);
            if (!res.IsSuccessStatusCode) return (new(), new());
            var parsed = await res.Content.ReadFromJsonAsync<TopProductsEnvelope>(JsonOpts, ct);
            var growing = parsed?.TopGrowing?.Select(p => new TopProductResponseItem(p.Name, p.GrowthRate, p.TotalSpend, p.RecentSpend)).ToList() ?? new();
            var declining = parsed?.TopDeclining?.Select(p => new TopProductResponseItem(p.Name, p.GrowthRate, p.TotalSpend, p.RecentSpend)).ToList() ?? new();
            return (growing, declining);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "ML top products call failed; returning empty.");
            return (new(), new());
        }
    }

    public async Task<List<AnomalyResponseItem>> AnomaliesAsync(IEnumerable<MonthHistoryPoint> history, CancellationToken ct = default)
    {
        try
        {
            var body = new
            {
                history = history.Select(h => new { year = h.Year, month = h.Month, total = h.Total })
            };
            using var res = await _http.PostAsJsonAsync("/predict/anomalies", body, JsonOpts, ct);
            if (!res.IsSuccessStatusCode) return new();
            var parsed = await res.Content.ReadFromJsonAsync<AnomaliesEnvelope>(JsonOpts, ct);
            return parsed?.Anomalies?.Select(a => new AnomalyResponseItem(a.Year, a.Month, a.Total, a.Score, a.Direction ?? "high")).ToList() ?? new();
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "ML anomalies call failed; returning empty.");
            return new();
        }
    }

    public async Task<bool> HealthCheckAsync(CancellationToken ct = default)
    {
        try
        {
            using var res = await _http.GetAsync("/health", ct);
            return res.IsSuccessStatusCode;
        }
        catch
        {
            return false;
        }
    }

    private class ForecastResponseEnvelope { public List<ForecastDto>? Forecast { get; set; } }
    private class ForecastDto
    {
        public int Year { get; set; }
        public int Month { get; set; }
        public decimal Total { get; set; }
        public decimal LowerBound { get; set; }
        public decimal UpperBound { get; set; }
    }

    private class ReorderResponseEnvelope { public List<ReorderDto>? Suggestions { get; set; } }
    private class ReorderDto
    {
        public Guid ProductId { get; set; }
        public decimal RecommendedOrderQty { get; set; }
        public int? DaysUntilStockout { get; set; }
    }

    private class TopProductsEnvelope
    {
        public List<TopProductDto>? TopGrowing { get; set; }
        public List<TopProductDto>? TopDeclining { get; set; }
    }
    private class TopProductDto
    {
        public string Name { get; set; } = "";
        public decimal GrowthRate { get; set; }
        public decimal TotalSpend { get; set; }
        public decimal RecentSpend { get; set; }
    }

    private class AnomaliesEnvelope { public List<AnomalyDto>? Anomalies { get; set; } }
    private class AnomalyDto
    {
        public int Year { get; set; }
        public int Month { get; set; }
        public decimal Total { get; set; }
        public decimal Score { get; set; }
        public string? Direction { get; set; }
    }
}
