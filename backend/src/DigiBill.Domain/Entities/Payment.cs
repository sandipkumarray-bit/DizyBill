using DigiBill.Domain.Enums;

namespace DigiBill.Domain.Entities;

public class Payment : BaseEntity
{
    public Guid BillId { get; set; }
    public decimal Amount { get; set; }
    public DateTime PaymentDate { get; set; }
    public PaymentMethod PaymentMethod { get; set; }
    public string? ReferenceNumber { get; set; }
    public string? Notes { get; set; }

    public string? VerificationOtp { get; set; }
    public DateTime? OtpGeneratedAt { get; set; }
    public DateTime? OtpExpiresAt { get; set; }
    public bool IsVerified { get; set; }
    public DateTime? VerifiedAt { get; set; }

    public Bill? Bill { get; set; }
}
