using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Payment;
using DigiBill.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DigiBill.API.Controllers;

[ApiController]
[Authorize]
[Route("api/payments")]
public class PaymentsController : ControllerBase
{
    private readonly IPaymentService _service;

    public PaymentsController(IPaymentService service)
    {
        _service = service;
    }

    [HttpGet("by-bill/{billId:guid}")]
    public async Task<IActionResult> GetByBill(Guid billId, CancellationToken ct)
    {
        var data = await _service.GetByBillAsync(billId, ct);
        return Ok(ApiResponse<List<PaymentDto>>.SuccessResponse(data));
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken ct)
    {
        var data = await _service.GetByIdAsync(id, ct);
        return Ok(ApiResponse<PaymentDto>.SuccessResponse(data));
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreatePaymentDto dto, CancellationToken ct)
    {
        var (payment, otp) = await _service.CreateAsync(dto, ct);
        return Ok(ApiResponse<object>.SuccessResponse(new { payment, otp },
            otp != null
                ? "Payment recorded. OTP generated — share with supplier to confirm."
                : "Payment recorded."));
    }

    [HttpPost("verify")]
    public async Task<IActionResult> Verify([FromBody] VerifyPaymentDto dto, CancellationToken ct)
    {
        var data = await _service.VerifyAsync(dto, ct);
        return Ok(ApiResponse<PaymentDto>.SuccessResponse(data, "Payment verified."));
    }

    [HttpPost("{id:guid}/resend-otp")]
    public async Task<IActionResult> ResendOtp(Guid id, CancellationToken ct)
    {
        var data = await _service.ResendOtpAsync(id, ct);
        return Ok(ApiResponse<PaymentVerificationResponseDto>.SuccessResponse(data));
    }

    [HttpPost("pay-now")]
    public async Task<IActionResult> PayNow([FromBody] PayNowRequestDto dto, CancellationToken ct)
    {
        var data = await _service.PayNowAsync(dto, ct);
        return Ok(ApiResponse<PaymentDto>.SuccessResponse(data, "Payment completed via gateway."));
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await _service.DeleteAsync(id, ct);
        return Ok(ApiResponse.Ok("Payment deleted."));
    }
}
