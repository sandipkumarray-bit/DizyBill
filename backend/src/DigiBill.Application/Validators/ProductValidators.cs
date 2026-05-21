using DigiBill.Application.DTOs.Product;
using FluentValidation;

namespace DigiBill.Application.Validators;

public class CreateProductValidator : AbstractValidator<CreateProductDto>
{
    public CreateProductValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Sku).MaximumLength(80);
        RuleFor(x => x.Category).MaximumLength(100);
        RuleFor(x => x.Unit).MaximumLength(40);
        RuleFor(x => x.StockQuantity).GreaterThanOrEqualTo(0);
        RuleFor(x => x.ReorderLevel).GreaterThanOrEqualTo(0);
        RuleFor(x => x.SellingPrice).GreaterThanOrEqualTo(0);
        RuleFor(x => x.LastPurchasePrice).GreaterThanOrEqualTo(0).When(x => x.LastPurchasePrice.HasValue);
    }
}

public class UpdateProductValidator : AbstractValidator<UpdateProductDto>
{
    public UpdateProductValidator()
    {
        Include(new CreateProductValidator());
    }
}

public class StockAdjustmentValidator : AbstractValidator<StockAdjustmentDto>
{
    public StockAdjustmentValidator()
    {
        RuleFor(x => x.Quantity).NotEqual(0).WithMessage("Adjustment quantity must not be zero.");
    }
}
