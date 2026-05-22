namespace DigiBill.Application.DTOs.Reports;

public class GstMonthlyReportDto
{
    public int Year { get; set; }
    public int Month { get; set; }
    public string MonthLabel { get; set; } = string.Empty; // "October 2024"

    public decimal TotalBills { get; set; }
    public decimal TotalTaxableValue { get; set; }     // sum of (totalAmount - taxAmount)
    public decimal TotalTaxAmount { get; set; }
    public decimal TotalGrossAmount { get; set; }      // totalAmount sum

    public int BillCount { get; set; }
    public int PaidBillCount { get; set; }
    public int UnpaidBillCount { get; set; }

    public List<GstSupplierBreakdownDto> SupplierBreakdown { get; set; } = new();
}

public class GstSupplierBreakdownDto
{
    public Guid SupplierId { get; set; }
    public string SupplierName { get; set; } = string.Empty;
    public string? GstNumber { get; set; }
    public int BillCount { get; set; }
    public decimal TaxableValue { get; set; }
    public decimal TaxAmount { get; set; }
    public decimal GrossAmount { get; set; }
}
