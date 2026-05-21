namespace DigiBill.Application.DTOs.Prediction;

public class MonthlyForecastPointDto
{
    public int Year { get; set; }
    public int Month { get; set; }
    public string Label { get; set; } = string.Empty;
    public decimal Total { get; set; }
    public decimal LowerBound { get; set; }
    public decimal UpperBound { get; set; }
    public bool IsForecast { get; set; }
}

public class MonthlyForecastDto
{
    public List<MonthlyForecastPointDto> History { get; set; } = new();
    public List<MonthlyForecastPointDto> Forecast { get; set; } = new();
}

public class ReorderSuggestionDto
{
    public Guid ProductId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public decimal CurrentStock { get; set; }
    public decimal AvgDailySales { get; set; }
    public decimal RecommendedOrderQty { get; set; }
    public int? DaysUntilStockout { get; set; }
}

public class TopProductTrendDto
{
    public string ProductName { get; set; } = string.Empty;
    public decimal GrowthRate { get; set; }       // monthly growth (percent)
    public decimal TotalSpend { get; set; }
    public decimal RecentSpend { get; set; }
}

public class TopProductsDto
{
    public List<TopProductTrendDto> TopGrowing { get; set; } = new();
    public List<TopProductTrendDto> TopDeclining { get; set; } = new();
}

public class AnomalyDto
{
    public int Year { get; set; }
    public int Month { get; set; }
    public string Label { get; set; } = string.Empty;
    public decimal Total { get; set; }
    public decimal Score { get; set; }
    public string Direction { get; set; } = "high"; // high or low
}

public class AnomaliesDto
{
    public List<AnomalyDto> Anomalies { get; set; } = new();
}
