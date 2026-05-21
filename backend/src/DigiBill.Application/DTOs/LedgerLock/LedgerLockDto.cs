namespace DigiBill.Application.DTOs.LedgerLock;

public class LedgerLockDto
{
    public Guid Id { get; set; }
    public Guid SupplierId { get; set; }
    public string SupplierName { get; set; } = string.Empty;
    public int Year { get; set; }
    public int Month { get; set; }
    public decimal TotalLocked { get; set; }
    public decimal TotalPaidAtLock { get; set; }
    public bool ShopkeeperConfirmed { get; set; }
    public bool SupplierConfirmed { get; set; }
    public bool IsLocked { get; set; }
    public DateTime? OtpExpiresAt { get; set; }
    public DateTime? LockedAt { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class LedgerLockWithOtpDto : LedgerLockDto
{
    /// <summary>
    /// Plain-text OTP returned only at creation/regeneration time so the requester can share with the counterparty.
    /// </summary>
    public string? Otp { get; set; }
}

public class RequestLockDto
{
    public Guid SupplierId { get; set; }
    public int Year { get; set; }
    public int Month { get; set; }
    public string? Notes { get; set; }
}

public class ConfirmLockDto
{
    public Guid LockId { get; set; }
    public string Otp { get; set; } = string.Empty;
}
