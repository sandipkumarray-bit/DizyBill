using DigiBill.Application.Common;
using DigiBill.Application.DTOs.LedgerLock;
using DigiBill.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DigiBill.API.Controllers;

[ApiController]
[Authorize]
[Route("api/ledger-locks")]
public class LedgerLocksController : ControllerBase
{
    private readonly ILedgerLockService _service;

    public LedgerLocksController(ILedgerLockService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<IActionResult> GetMine(CancellationToken ct)
    {
        var data = await _service.GetMineAsync(ct);
        return Ok(ApiResponse<List<LedgerLockDto>>.SuccessResponse(data));
    }

    [HttpGet("by-supplier/{supplierId:guid}")]
    public async Task<IActionResult> ForSupplier(Guid supplierId, CancellationToken ct)
    {
        var data = await _service.GetForSupplierAsync(supplierId, ct);
        return Ok(ApiResponse<List<LedgerLockDto>>.SuccessResponse(data));
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken ct)
    {
        var data = await _service.GetByIdAsync(id, ct);
        return Ok(ApiResponse<LedgerLockDto>.SuccessResponse(data));
    }

    [HttpPost("request")]
    public async Task<IActionResult> RequestLock([FromBody] RequestLockDto dto, CancellationToken ct)
    {
        var data = await _service.RequestAsync(dto, ct);
        return Ok(ApiResponse<LedgerLockWithOtpDto>.SuccessResponse(data, "Lock requested. Share the OTP with the supplier."));
    }

    [HttpPost("confirm")]
    public async Task<IActionResult> Confirm([FromBody] ConfirmLockDto dto, CancellationToken ct)
    {
        var data = await _service.ConfirmAsync(dto, ct);
        return Ok(ApiResponse<LedgerLockDto>.SuccessResponse(data, "Lock confirmed."));
    }

    [HttpPost("{id:guid}/regenerate-otp")]
    public async Task<IActionResult> RegenerateOtp(Guid id, CancellationToken ct)
    {
        var data = await _service.RegenerateOtpAsync(id, ct);
        return Ok(ApiResponse<LedgerLockWithOtpDto>.SuccessResponse(data, "New OTP generated."));
    }
}
