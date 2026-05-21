using DigiBill.Application.DTOs.Bill;
using FluentValidation;

namespace DigiBill.Application.Validators;

public class CreateBillItemValidator : AbstractValidator<CreateBillItemDto>
{
    public CreateBillItemValidator()
    {
        RuleFor(x => x.ProductName).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Quantity).GreaterThan(0);
        RuleFor(x => x.UnitPrice).GreaterThanOrEqualTo(0);
    }
}

public class CreateBillValidator : AbstractValidator<CreateBillDto>
{
    public CreateBillValidator()
    {
        RuleFor(x => x.SupplierId).NotEmpty();
        RuleFor(x => x.BillDate).NotEmpty();
        RuleFor(x => x.Items).NotEmpty().WithMessage("At least one item is required.");
        RuleForEach(x => x.Items).SetValidator(new CreateBillItemValidator());
        RuleFor(x => x.TaxAmount).GreaterThanOrEqualTo(0);
        RuleFor(x => x.DiscountAmount).GreaterThanOrEqualTo(0);
    }
}

public class UpdateBillValidator : AbstractValidator<UpdateBillDto>
{
    public UpdateBillValidator()
    {
        Include(new CreateBillValidator());
    }
}
