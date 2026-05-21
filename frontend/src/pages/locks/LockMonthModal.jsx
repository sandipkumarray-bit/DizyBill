import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Copy, CheckCircle2 } from 'lucide-react';
import Modal from '../../components/ui/Modal.jsx';
import { ledgerLocksApi } from '../../api/ledgerLocks.js';
import { apiErrorMessage } from '../../api/client.js';
import { MONTH_OPTIONS } from '../../constants';

export default function LockMonthModal({ open, supplierId, supplierName, onCancel, onSubmitted }) {
  const now = new Date();
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm({
    defaultValues: { year: now.getFullYear(), month: now.getMonth() + 1, notes: '' },
  });
  const [result, setResult] = useState(null);

  useEffect(() => {
    reset({ year: now.getFullYear(), month: now.getMonth() + 1, notes: '' });
    setResult(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function onSubmit(values) {
    try {
      const res = await ledgerLocksApi.request({
        supplierId,
        year: Number(values.year),
        month: Number(values.month),
        notes: values.notes,
      });
      setResult(res);
      toast.success('Lock request created. Share the OTP with the supplier.');
      onSubmitted?.();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to create lock'));
    }
  }

  function copyOtp() {
    if (result?.otp) {
      navigator.clipboard.writeText(result.otp).catch(() => {});
      toast.success('OTP copied');
    }
  }

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={`Lock ledger month${supplierName ? ' · ' + supplierName : ''}`}
      footer={
        result ? (
          <button className="btn-primary" onClick={onCancel}>Done</button>
        ) : (
          <>
            <button className="btn-secondary" onClick={onCancel} disabled={isSubmitting}>Cancel</button>
            <button className="btn-primary" onClick={handleSubmit(onSubmit)} disabled={isSubmitting}>
              {isSubmitting ? 'Locking…' : 'Request lock'}
            </button>
          </>
        )
      }
    >
      {!result ? (
        <form className="space-y-3" onSubmit={handleSubmit(onSubmit)}>
          <p className="text-sm text-slate-600">
            Locking freezes the bills for the selected month against further edits / deletes once the supplier confirms.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Month</label>
              <select className="input" {...register('month', { valueAsNumber: true })}>
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Year</label>
              <input className="input" type="number" {...register('year', { valueAsNumber: true })} />
            </div>
          </div>
          <div>
            <label className="label">Notes (optional)</label>
            <textarea rows={2} className="input" {...register('notes')} />
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="p-4 bg-green-50 border border-green-200 rounded-lg flex items-start gap-2">
            <CheckCircle2 className="text-green-600 mt-0.5" size={20} />
            <div>
              <div className="font-medium text-green-800">Lock requested</div>
              <div className="text-sm text-green-700 mt-1">
                Total locked: ₹{result.totalLocked?.toFixed?.(2) ?? result.totalLocked} ·
                Paid: ₹{result.totalPaidAtLock?.toFixed?.(2) ?? result.totalPaidAtLock}
              </div>
            </div>
          </div>
          <div>
            <label className="label">Share this OTP with the supplier</label>
            <div className="flex items-center gap-2">
              <input
                className="input font-mono text-lg tracking-widest text-center"
                value={result.otp || ''}
                readOnly
              />
              <button type="button" className="btn-secondary" onClick={copyOtp}>
                <Copy size={14} /> Copy
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              The supplier will enter this OTP to confirm. Expires in 24 hours.
            </p>
          </div>
        </div>
      )}
    </Modal>
  );
}
