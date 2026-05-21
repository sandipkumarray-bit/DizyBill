namespace DigiBill.Application.Interfaces;

public record MonthHistoryPoint(int Year, int Month, decimal Total);

public record ForecastResponsePoint(int Year, int Month, decimal Total, decimal LowerBound, decimal UpperBound);

public record ReorderInputProduct(Guid Id, string Name, decimal Stock, decimal AvgDailySales, int LeadTimeDays);

public record ReorderResponseItem(Guid ProductId, decimal RecommendedOrderQty, int? DaysUntilStockout);

public record ProductMonthItem(string Name, int Year, int Month, decimal Quantity, decimal Total);

public record TopProductResponseItem(string Name, decimal GrowthRate, decimal TotalSpend, decimal RecentSpend);

public record AnomalyResponseItem(int Year, int Month, decimal Total, decimal Score, string Direction);

public interface IPredictionClient
{
    Task<List<ForecastResponsePoint>> MonthlyForecastAsync(IEnumerable<MonthHistoryPoint> history, int horizon, CancellationToken ct = default);
    Task<List<ReorderResponseItem>> ReorderSuggestionsAsync(IEnumerable<ReorderInputProduct> products, CancellationToken ct = default);
    Task<(List<TopProductResponseItem> Growing, List<TopProductResponseItem> Declining)> TopProductsAsync(IEnumerable<ProductMonthItem> items, CancellationToken ct = default);
    Task<List<AnomalyResponseItem>> AnomaliesAsync(IEnumerable<MonthHistoryPoint> history, CancellationToken ct = default);
    Task<bool> HealthCheckAsync(CancellationToken ct = default);
}
