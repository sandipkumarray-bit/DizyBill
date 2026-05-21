namespace DigiBill.Domain.Enums;

public enum NotificationType
{
    DueReminder = 0,
    OverDue = 1,
    PaymentReceived = 2,
    LowStock = 3,
    DigitalInvoice = 4,
    LedgerLockRequest = 5,
    LedgerLockConfirmed = 6,
    System = 7
}
