using DigiBill.Domain.Enums;

namespace DigiBill.Domain.Entities;

/// <summary>
/// Connects a Supplier-role user account to a Shopkeeper-role user account.
/// Enables the "SmartStock Partner / Zero-Scan" workflow (PDF Future Work §2).
/// </summary>
public class SupplierLink : BaseEntity
{
    public Guid SupplierUserId { get; set; }           // User with Role=Supplier
    public Guid ShopkeeperUserId { get; set; }         // User with Role=Shopkeeper
    public Guid? SupplierEntityId { get; set; }        // Linked Supplier record in shopkeeper's ledger
    public SupplierLinkStatus Status { get; set; } = SupplierLinkStatus.Pending;
    public string? Message { get; set; }
    public DateTime? RespondedAt { get; set; }

    public User? SupplierUser { get; set; }
    public User? ShopkeeperUser { get; set; }
    public Supplier? SupplierEntity { get; set; }
}
