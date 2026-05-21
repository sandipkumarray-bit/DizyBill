import { format, parseISO, isValid, differenceInDays } from 'date-fns';

export function formatCurrency(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatNumber(value) {
  return new Intl.NumberFormat('en-IN').format(Number(value || 0));
}

export function formatDate(value, pattern = 'dd MMM yyyy') {
  if (!value) return '—';
  const d = typeof value === 'string' ? parseISO(value) : value;
  return isValid(d) ? format(d, pattern) : '—';
}

export function formatDateTime(value) {
  return formatDate(value, 'dd MMM yyyy, hh:mm a');
}

export function daysUntil(value) {
  if (!value) return null;
  const d = typeof value === 'string' ? parseISO(value) : value;
  if (!isValid(d)) return null;
  return differenceInDays(d, new Date());
}

export function toIsoDateInputValue(value) {
  if (!value) return '';
  const d = typeof value === 'string' ? parseISO(value) : value;
  return isValid(d) ? format(d, 'yyyy-MM-dd') : '';
}
