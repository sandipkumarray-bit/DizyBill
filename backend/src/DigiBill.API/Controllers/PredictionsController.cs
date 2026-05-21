using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Prediction;
using DigiBill.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DigiBill.API.Controllers;

[ApiController]
[Authorize]
[Route("api/predictions")]
public class PredictionsController : ControllerBase
{
    private readonly IPredictionService _service;

    public PredictionsController(IPredictionService service)
    {
        _service = service;
    }

    [HttpGet("monthly-forecast")]
    public async Task<IActionResult> Monthly([FromQuery] int horizon = 3, [FromQuery] int historyMonths = 12, CancellationToken ct = default)
    {
        var data = await _service.GetMonthlyForecastAsync(horizon, historyMonths, ct);
        return Ok(ApiResponse<MonthlyForecastDto>.SuccessResponse(data));
    }

    [HttpGet("reorder")]
    public async Task<IActionResult> Reorder(CancellationToken ct)
    {
        var data = await _service.GetReorderSuggestionsAsync(ct);
        return Ok(ApiResponse<List<ReorderSuggestionDto>>.SuccessResponse(data));
    }

    [HttpGet("top-products")]
    public async Task<IActionResult> TopProducts(CancellationToken ct)
    {
        var data = await _service.GetTopProductsAsync(ct);
        return Ok(ApiResponse<TopProductsDto>.SuccessResponse(data));
    }

    [HttpGet("anomalies")]
    public async Task<IActionResult> Anomalies(CancellationToken ct)
    {
        var data = await _service.GetAnomaliesAsync(ct);
        return Ok(ApiResponse<AnomaliesDto>.SuccessResponse(data));
    }

    [HttpGet("health")]
    public async Task<IActionResult> Health(CancellationToken ct)
    {
        var ok = await _service.HealthAsync(ct);
        return Ok(ApiResponse<object>.SuccessResponse(new { mlServiceAvailable = ok }));
    }
}
