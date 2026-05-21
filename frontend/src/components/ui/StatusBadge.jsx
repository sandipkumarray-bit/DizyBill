import { PAYMENT_STATUS_BADGE, PAYMENT_STATUS_LABEL } from '../../constants';

export default function StatusBadge({ status }) {
  return (
    <span className={PAYMENT_STATUS_BADGE[status] || 'badge-gray'}>
      {PAYMENT_STATUS_LABEL[status] || 'Unknown'}
    </span>
  );
}
