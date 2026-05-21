namespace DigiBill.Domain.Entities;

public class LedgerLock : BaseEntity
{
    public Guid UserId { get; set; }                // Shopkeeper user
    public Guid SupplierId { get; set; }
    public int Year { get; set; }
    public int Month { get; set; }

    public decimal TotalLocked { get; set; }         // Sum of bills in period at time of lock
    public decimal TotalPaidAtLock { get; set; }

    public bool ShopkeeperConfirmed { get; set; }
    public bool SupplierConfirmed { get; set; }
    public bool IsLocked => ShopkeeperConfirmed && SupplierConfirmed;

    public string? OtpHash { get; set; }
    public DateTime? OtpExpiresAt { get; set; }
    public DateTime? LockedAt { get; set; }

    public string? Notes { get; set; }

    public User? User { get; set; }
    public Supplier? Supplier { get; set; }
}
