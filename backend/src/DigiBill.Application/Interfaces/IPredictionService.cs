using DigiBill.Application.DTOs.Prediction;

namespace DigiBill.Application.Interfaces;

public interface IPredictionService
{
    Task<MonthlyForecastDto> GetMonthlyForecastAsync(int horizon, int historyMonths, CancellationToken ct = default);
    Task<List<ReorderSuggestionDto>> GetReorderSuggestionsAsync(CancellationToken ct = default);
    Task<TopProductsDto> GetTopProductsAsync(CancellationToken ct = default);
    Task<AnomaliesDto> GetAnomaliesAsync(CancellationToken ct = default);
    Task<bool> HealthAsync(CancellationToken ct = default);
}
