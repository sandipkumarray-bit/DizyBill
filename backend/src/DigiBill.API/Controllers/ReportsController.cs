using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Reports;
using DigiBill.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DigiBill.API.Controllers;

[ApiController]
[Route("api/reports")]
[Authorize]
public class ReportsController : ControllerBase
{
    private readonly IReportsService _reports;

    public ReportsController(IReportsService reports) => _reports = reports;

    [HttpGet("gst")]
    public async Task<IActionResult> GstMonthly([FromQuery] int year, [FromQuery] int month, CancellationToken ct)
    {
        if (year == 0) year = DateTime.UtcNow.Year;
        if (month == 0) month = DateTime.UtcNow.Month;
        var dto = await _reports.GetGstMonthlyReportAsync(year, month, ct);
        return Ok(ApiResponse<GstMonthlyReportDto>.SuccessResponse(dto));
    }
}
