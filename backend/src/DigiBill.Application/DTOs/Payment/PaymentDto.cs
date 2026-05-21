using DigiBill.Domain.Enums;

namespace DigiBill.Application.DTOs.Payment;

public class PaymentDto
{
    public Guid Id { get; set; }
    public Guid BillId { get; set; }
    public string BillNumber { get; set; } = string.Empty;
    public string SupplierName { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public DateTime PaymentDate { get; set; }
    public PaymentMethod PaymentMethod { get; set; }
    public string PaymentMethodName => PaymentMethod.ToString();
    public string? ReferenceNumber { get; set; }
    public string? Notes { get; set; }
    public bool IsVerified { get; set; }
    public bool RequiresVerification { get; set; }
    public DateTime? VerifiedAt { get; set; }
    public DateTime? OtpExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class CreatePaymentDto
{
    public Guid BillId { get; set; }
    public decimal Amount { get; set; }
    public DateTime PaymentDate { get; set; }
    public PaymentMethod PaymentMethod { get; set; }
    public string? ReferenceNumber { get; set; }
    public string? Notes { get; set; }
}

public class VerifyPaymentDto
{
    public Guid PaymentId { get; set; }
    public string Otp { get; set; } = string.Empty;
}

public class PaymentVerificationResponseDto
{
    public Guid PaymentId { get; set; }
    public string Otp { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public string Message { get; set; } = string.Empty;
}

public class PayNowRequestDto
{
    public Guid BillId { get; set; }
    public decimal Amount { get; set; }
    public string? GatewayReference { get; set; }
    public string? Notes { get; set; }
}
