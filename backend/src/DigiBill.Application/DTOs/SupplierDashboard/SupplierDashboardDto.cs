namespace DigiBill.Application.DTOs.SupplierDashboard;

public class SupplierDashboardSummaryDto
{
    public int LinkedShopkeepers { get; set; }
    public int PendingLinkRequests { get; set; }
    public int InvoicesSent { get; set; }
    public decimal TotalInvoiced { get; set; }
    public decimal TotalCollected { get; set; }
    public decimal TotalOutstanding { get; set; }
    public int InvoicesThisMonth { get; set; }
    public decimal ThisMonthInvoiced { get; set; }
    public decimal OnTimePaymentRate { get; set; }   // 0..1
    public List<SupplierTopShopkeeperDto> TopShopkeepers { get; set; } = new();
    public List<SupplierMonthlyDto> MonthlyTrend { get; set; } = new();
}

public class SupplierTopShopkeeperDto
{
    public Guid ShopkeeperUserId { get; set; }
    public string ShopName { get; set; } = string.Empty;
    public int InvoiceCount { get; set; }
    public decimal TotalInvoiced { get; set; }
    public decimal TotalCollected { get; set; }
    public decimal Outstanding { get; set; }
}

public class SupplierMonthlyDto
{
    public int Year { get; set; }
    public int Month { get; set; }
    public string Label { get; set; } = string.Empty;
    public decimal Invoiced { get; set; }
    public decimal Collected { get; set; }
}
