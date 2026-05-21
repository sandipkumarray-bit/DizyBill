using DigiBill.Application.DTOs.Bill;

namespace DigiBill.Application.DTOs.DigitalInvoice;

public class CreateDigitalInvoiceDto
{
    public Guid ShopkeeperUserId { get; set; }
    public string BillNumber { get; set; } = string.Empty;
    public DateTime BillDate { get; set; }
    public DateTime? DueDate { get; set; }
    public decimal TaxAmount { get; set; }
    public decimal DiscountAmount { get; set; }
    public string? Notes { get; set; }
    public List<CreateBillItemDto> Items { get; set; } = new();
}

public class DigitalInvoiceListItemDto
{
    public Guid Id { get; set; }
    public Guid ShopkeeperUserId { get; set; }
    public string ShopkeeperShopName { get; set; } = string.Empty;
    public string BillNumber { get; set; } = string.Empty;
    public DateTime BillDate { get; set; }
    public DateTime? DueDate { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal AmountPaid { get; set; }
    public decimal AmountDue { get; set; }
    public string PaymentStatusName { get; set; } = string.Empty;
}
