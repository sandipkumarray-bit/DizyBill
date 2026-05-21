using DigiBill.Application.Common;
using DigiBill.Application.DTOs.SupplierLink;
using DigiBill.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DigiBill.API.Controllers;

[ApiController]
[Authorize]
[Route("api/supplier-links")]
public class SupplierLinksController : ControllerBase
{
    private readonly ISupplierLinkService _service;

    public SupplierLinksController(ISupplierLinkService service)
    {
        _service = service;
    }

    [HttpGet("search")]
    public async Task<IActionResult> Search([FromQuery] string q, CancellationToken ct)
    {
        var data = await _service.SearchShopkeepersAsync(q, ct);
        return Ok(ApiResponse<List<SearchShopkeeperDto>>.SuccessResponse(data));
    }

    [HttpGet("my")]
    public async Task<IActionResult> My(CancellationToken ct)
    {
        var data = await _service.GetMyLinksAsync(ct);
        return Ok(ApiResponse<List<SupplierLinkDto>>.SuccessResponse(data));
    }

    [HttpPost("request")]
    public async Task<IActionResult> RequestLink([FromBody] RequestLinkDto dto, CancellationToken ct)
    {
        var data = await _service.RequestLinkAsync(dto, ct);
        return Ok(ApiResponse<SupplierLinkDto>.SuccessResponse(data, "Link request sent."));
    }

    [HttpPost("{id:guid}/respond")]
    public async Task<IActionResult> Respond(Guid id, [FromBody] RespondLinkDto dto, CancellationToken ct)
    {
        var data = await _service.RespondAsync(id, dto, ct);
        return Ok(ApiResponse<SupplierLinkDto>.SuccessResponse(data, dto.Accept ? "Link accepted." : "Link rejected."));
    }

    [HttpPost("{id:guid}/revoke")]
    public async Task<IActionResult> Revoke(Guid id, CancellationToken ct)
    {
        await _service.RevokeAsync(id, ct);
        return Ok(ApiResponse.Ok("Link revoked."));
    }
}
