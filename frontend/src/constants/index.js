export const PAYMENT_STATUS = {
  PENDING: 0,
  PARTIALLY_PAID: 1,
  PAID: 2,
  AWAITING_VERIFICATION: 3,
};

export const PAYMENT_STATUS_LABEL = {
  0: 'Pending',
  1: 'Partially Paid',
  2: 'Paid',
  3: 'Awaiting OTP',
};

export const PAYMENT_STATUS_BADGE = {
  0: 'badge-red',
  1: 'badge-yellow',
  2: 'badge-green',
  3: 'badge-blue',
};

export const PAYMENT_METHOD = {
  CASH: 0,
  UPI: 1,
  BANK: 2,
  CHEQUE: 3,
  OTHER: 4,
};

export const PAYMENT_METHOD_LABEL = {
  0: 'Cash',
  1: 'UPI',
  2: 'Bank Transfer',
  3: 'Cheque',
  4: 'Other',
};

export const PAYMENT_METHOD_OPTIONS = [
  { value: 0, label: 'Cash' },
  { value: 1, label: 'UPI' },
  { value: 2, label: 'Bank Transfer' },
  { value: 3, label: 'Cheque' },
  { value: 4, label: 'Other' },
];

export const STORAGE_KEYS = {
  TOKEN: 'digibill_token',
  USER: 'digibill_user',
};

export const USER_ROLE = {
  SHOPKEEPER: 'Shopkeeper',
  SUPPLIER: 'Supplier',
};

export const USER_ROLE_OPTIONS = [
  { value: 'Shopkeeper', label: 'Shopkeeper (Kirana / retailer)' },
  { value: 'Supplier', label: 'Supplier / Wholesaler' },
];

export const NOTIFICATION_TYPE_LABEL = {
  DueReminder: 'Due reminder',
  OverDue: 'Overdue',
  PaymentReceived: 'Payment received',
  LowStock: 'Low stock',
  DigitalInvoice: 'Digital invoice',
  LedgerLockRequest: 'Ledger lock request',
  LedgerLockConfirmed: 'Ledger locked',
  System: 'System',
};

export const SUPPLIER_LINK_STATUS_LABEL = {
  Pending: 'Pending',
  Active: 'Active',
  Rejected: 'Rejected',
  Revoked: 'Revoked',
};

export const SUPPLIER_LINK_STATUS_BADGE = {
  Pending: 'badge-yellow',
  Active: 'badge-green',
  Rejected: 'badge-red',
  Revoked: 'badge-gray',
};

export const MONTH_OPTIONS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];
