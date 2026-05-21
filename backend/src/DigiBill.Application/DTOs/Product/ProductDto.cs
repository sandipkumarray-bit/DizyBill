namespace DigiBill.Application.DTOs.Product;

public class ProductDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Sku { get; set; }
    public string? Category { get; set; }
    public string? Unit { get; set; }
    public decimal StockQuantity { get; set; }
    public decimal ReorderLevel { get; set; }
    public decimal? LastPurchasePrice { get; set; }
    public decimal SellingPrice { get; set; }
    public bool IsLowStock => ReorderLevel > 0 && StockQuantity <= ReorderLevel;
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public class CreateProductDto
{
    public string Name { get; set; } = string.Empty;
    public string? Sku { get; set; }
    public string? Category { get; set; }
    public string? Unit { get; set; }
    public decimal StockQuantity { get; set; }
    public decimal ReorderLevel { get; set; }
    public decimal? LastPurchasePrice { get; set; }
    public decimal SellingPrice { get; set; }
}

public class UpdateProductDto : CreateProductDto { }

public class StockAdjustmentDto
{
    public decimal Quantity { get; set; }  // positive = increase, negative = decrease
    public string? Reason { get; set; }
}
