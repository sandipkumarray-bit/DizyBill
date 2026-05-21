using DigiBill.Application.DTOs.Bill;

namespace DigiBill.Application.DTOs.Supplier;

public class SupplierDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? ContactPerson { get; set; }
    public string PhoneNumber { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string? GstNumber { get; set; }
    public string? Category { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }

    public decimal TotalSpend { get; set; }
    public decimal TotalOutstanding { get; set; }
    public int TotalBills { get; set; }
    public List<BillListItemDto> RecentBills { get; set; } = new();
}

public class CreateSupplierDto
{
    public string Name { get; set; } = string.Empty;
    public string? ContactPerson { get; set; }
    public string PhoneNumber { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string? GstNumber { get; set; }
    public string? Category { get; set; }
    public string? Notes { get; set; }
}

public class UpdateSupplierDto : CreateSupplierDto { }
