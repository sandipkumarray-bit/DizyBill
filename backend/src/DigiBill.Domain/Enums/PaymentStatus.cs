namespace DigiBill.Domain.Enums;

public enum PaymentStatus
{
    Pending = 0,
    PartiallyPaid = 1,
    Paid = 2,
    AwaitingVerification = 3
}
