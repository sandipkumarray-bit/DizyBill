using DigiBill.Domain.Enums;

namespace DigiBill.Application.DTOs.Dashboard;

public class DashboardSummaryDto
{
    public decimal CurrentMonthSpend { get; set; }
    public decimal TotalYearlyExpenditure { get; set; }
    public decimal TotalOutstanding { get; set; }
    public decimal TotalPaidAmount { get; set; }
    public int TotalBills { get; set; }
    public int TotalSuppliers { get; set; }
    public int PendingBillsCount { get; set; }
    public int OverdueBillsCount { get; set; }
    public List<MonthlyExpenditureDto> MonthlyTrend { get; set; } = new();
    public List<SupplierSpendDto> TopSuppliers { get; set; } = new();
    public List<ProductSpendDto> TopProducts { get; set; } = new();
    public List<UpcomingDueDto> UpcomingDues { get; set; } = new();
}

public class MonthlyExpenditureDto
{
    public int Year { get; set; }
    public int Month { get; set; }
    public string Label { get; set; } = string.Empty;
    public decimal Total { get; set; }
}

public class SupplierSpendDto
{
    public Guid SupplierId { get; set; }
    public string Name { get; set; } = string.Empty;
    public decimal TotalSpend { get; set; }
    public decimal AmountDue { get; set; }
    public int BillCount { get; set; }
}

public class ProductSpendDto
{
    public string ProductName { get; set; } = string.Empty;
    public decimal TotalQuantity { get; set; }
    public decimal TotalSpend { get; set; }
    public int PurchaseCount { get; set; }
}

public class UpcomingDueDto
{
    public Guid Id { get; set; }
    public string BillNumber { get; set; } = string.Empty;
    public Guid SupplierId { get; set; }
    public string SupplierName { get; set; } = string.Empty;
    public DateTime DueDate { get; set; }
    public decimal AmountDue { get; set; }
    public int DaysUntilDue { get; set; }
    public PaymentStatus PaymentStatus { get; set; }
}
