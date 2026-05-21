using DigiBill.Domain.Enums;

namespace DigiBill.Domain.Entities;

public class Bill : BaseEntity
{
    public Guid UserId { get; set; }
    public Guid SupplierId { get; set; }
    public string BillNumber { get; set; } = string.Empty;
    public DateTime BillDate { get; set; }
    public DateTime? DueDate { get; set; }
    public decimal SubTotal { get; set; }
    public decimal TaxAmount { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal AmountPaid { get; set; }
    public PaymentStatus PaymentStatus { get; set; } = PaymentStatus.Pending;
    public string? Notes { get; set; }
    public string? ImageUrl { get; set; }
    public bool IsScanned { get; set; }                  // OCR-scanned paper bill
    public bool IsDigital { get; set; }                  // Created via supplier's digital invoicing
    public Guid? CreatedBySupplierUserId { get; set; }   // If IsDigital, who pushed it
    public bool IsLocked { get; set; }                   // Inside a confirmed LedgerLock period

    public User? User { get; set; }
    public Supplier? Supplier { get; set; }
    public ICollection<BillItem> Items { get; set; } = new List<BillItem>();
    public ICollection<Payment> Payments { get; set; } = new List<Payment>();

    public decimal AmountDue => TotalAmount - AmountPaid;
}
