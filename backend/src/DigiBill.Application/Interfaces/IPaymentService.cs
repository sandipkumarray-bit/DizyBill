using DigiBill.Application.DTOs.Payment;

namespace DigiBill.Application.Interfaces;

public interface IPaymentService
{
    Task<List<PaymentDto>> GetByBillAsync(Guid billId, CancellationToken ct = default);
    Task<PaymentDto> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<(PaymentDto Payment, PaymentVerificationResponseDto? Otp)> CreateAsync(CreatePaymentDto dto, CancellationToken ct = default);
    Task<PaymentDto> VerifyAsync(VerifyPaymentDto dto, CancellationToken ct = default);
    Task<PaymentVerificationResponseDto> ResendOtpAsync(Guid paymentId, CancellationToken ct = default);
    Task<PaymentDto> PayNowAsync(PayNowRequestDto dto, CancellationToken ct = default);
    Task DeleteAsync(Guid id, CancellationToken ct = default);
}
