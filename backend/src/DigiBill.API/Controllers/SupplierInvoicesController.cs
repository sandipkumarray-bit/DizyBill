using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Bill;
using DigiBill.Application.DTOs.DigitalInvoice;
using DigiBill.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DigiBill.API.Controllers;

[ApiController]
[Authorize(Roles = "Supplier")]
[Route("api/supplier-invoices")]
public class SupplierInvoicesController : ControllerBase
{
    private readonly IDigitalInvoiceService _service;

    public SupplierInvoicesController(IDigitalInvoiceService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<IActionResult> Get(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? search = null,
        CancellationToken ct = default)
    {
        var data = await _service.GetSentAsync(page, pageSize, search, ct);
        return Ok(ApiResponse<PagedResult<DigitalInvoiceListItemDto>>.SuccessResponse(data));
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken ct)
    {
        var data = await _service.GetByIdAsync(id, ct);
        return Ok(ApiResponse<BillDto>.SuccessResponse(data));
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateDigitalInvoiceDto dto, CancellationToken ct)
    {
        var data = await _service.CreateAsync(dto, ct);
        return Ok(ApiResponse<BillDto>.SuccessResponse(data, "Digital invoice sent."));
    }
}
