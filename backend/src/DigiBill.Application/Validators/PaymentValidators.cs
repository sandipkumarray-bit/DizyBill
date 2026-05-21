using DigiBill.Application.DTOs.Payment;
using FluentValidation;

namespace DigiBill.Application.Validators;

public class CreatePaymentValidator : AbstractValidator<CreatePaymentDto>
{
    public CreatePaymentValidator()
    {
        RuleFor(x => x.BillId).NotEmpty();
        RuleFor(x => x.Amount).GreaterThan(0);
        RuleFor(x => x.PaymentDate).NotEmpty();
    }
}

public class VerifyPaymentValidator : AbstractValidator<VerifyPaymentDto>
{
    public VerifyPaymentValidator()
    {
        RuleFor(x => x.PaymentId).NotEmpty();
        RuleFor(x => x.Otp).NotEmpty().Length(6).WithMessage("OTP must be 6 digits.");
    }
}

public class PayNowRequestValidator : AbstractValidator<PayNowRequestDto>
{
    public PayNowRequestValidator()
    {
        RuleFor(x => x.BillId).NotEmpty();
        RuleFor(x => x.Amount).GreaterThan(0);
    }
}
