using DigiBill.Application.Common;
using DigiBill.Application.DTOs.SupplierDashboard;
using DigiBill.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DigiBill.API.Controllers;

[ApiController]
[Authorize(Roles = "Supplier")]
[Route("api/supplier-dashboard")]
public class SupplierDashboardController : ControllerBase
{
    private readonly ISupplierDashboardService _service;

    public SupplierDashboardController(ISupplierDashboardService service)
    {
        _service = service;
    }

    [HttpGet("summary")]
    public async Task<IActionResult> Summary(CancellationToken ct)
    {
        var data = await _service.GetSummaryAsync(ct);
        return Ok(ApiResponse<SupplierDashboardSummaryDto>.SuccessResponse(data));
    }
}
