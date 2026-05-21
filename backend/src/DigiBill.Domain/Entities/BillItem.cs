namespace DigiBill.Domain.Entities;

public class BillItem : BaseEntity
{
    public Guid BillId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public string? Unit { get; set; }
    public decimal Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal TotalPrice { get; set; }

    public Bill? Bill { get; set; }
}
