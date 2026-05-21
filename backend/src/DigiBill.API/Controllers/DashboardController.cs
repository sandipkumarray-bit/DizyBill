using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Dashboard;
using DigiBill.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DigiBill.API.Controllers;

[ApiController]
[Authorize]
[Route("api/dashboard")]
public class DashboardController : ControllerBase
{
    private readonly IDashboardService _service;

    public DashboardController(IDashboardService service)
    {
        _service = service;
    }

    [HttpGet("summary")]
    public async Task<IActionResult> Summary(CancellationToken ct)
    {
        var data = await _service.GetSummaryAsync(ct);
        return Ok(ApiResponse<DashboardSummaryDto>.SuccessResponse(data));
    }

    [HttpGet("monthly-trend")]
    public async Task<IActionResult> MonthlyTrend([FromQuery] int months = 6, CancellationToken ct = default)
    {
        var data = await _service.GetMonthlyTrendAsync(months, ct);
        return Ok(ApiResponse<List<MonthlyExpenditureDto>>.SuccessResponse(data));
    }

    [HttpGet("supplier-spend")]
    public async Task<IActionResult> SupplierSpend([FromQuery] int top = 10, CancellationToken ct = default)
    {
        var data = await _service.GetSupplierSpendAsync(top, ct);
        return Ok(ApiResponse<List<SupplierSpendDto>>.SuccessResponse(data));
    }

    [HttpGet("product-spend")]
    public async Task<IActionResult> ProductSpend([FromQuery] int top = 10, CancellationToken ct = default)
    {
        var data = await _service.GetProductSpendAsync(top, ct);
        return Ok(ApiResponse<List<ProductSpendDto>>.SuccessResponse(data));
    }

    [HttpGet("upcoming-dues")]
    public async Task<IActionResult> UpcomingDues([FromQuery] int days = 7, CancellationToken ct = default)
    {
        var data = await _service.GetUpcomingDuesAsync(days, ct);
        return Ok(ApiResponse<List<UpcomingDueDto>>.SuccessResponse(data));
    }
}
