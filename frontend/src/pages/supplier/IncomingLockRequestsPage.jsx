import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Lock, ShieldCheck } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { FullPageSpinner } from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { ledgerLocksApi } from '../../api/ledgerLocks.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatCurrency, formatDate } from '../../utils/format.js';
import { MONTH_OPTIONS } from '../../constants';

export default function IncomingLockRequestsPage() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [confirming, setConfirming] = useState(null); // lock object
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const data = await ledgerLocksApi.mine();
      setItems(data || []);
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  function monthLabel(m) {
    return MONTH_OPTIONS.find((x) => x.value === m)?.label || m;
  }

  async function submitConfirm() {
    if (!confirming || !otp.trim()) return toast.error('Enter the OTP');
    setBusy(true);
    try {
      await ledgerLocksApi.confirm({ lockId: confirming.id, otp: otp.trim() });
      toast.success('Lock confirmed');
      setConfirming(null);
      setOtp('');
      load();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <FullPageSpinner />;

  const pending = items.filter((l) => !l.isLocked);
  const completed = items.filter((l) => l.isLocked);

  return (
    <>
      <PageHeader
        title="Ledger lock requests"
        subtitle="Reconciliation requests from shopkeepers — enter the OTP they share to confirm."
      />

      <div className="card mb-6">
        <div className="px-4 py-3 border-b border-slate-200 font-medium text-slate-800">
          Pending ({pending.length})
        </div>
        {pending.length === 0 ? (
          <EmptyState icon={Lock} title="No pending locks" description="You're all caught up." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {pending.map((l) => (
              <li key={l.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-slate-800">{l.supplierName}</div>
                  <div className="text-xs text-slate-500">
                    {monthLabel(l.month)} {l.year} · Total {formatCurrency(l.totalLocked)} · Paid {formatCurrency(l.totalPaidAtLock)}
                  </div>
                  {l.otpExpiresAt && (
                    <div className="text-xs text-slate-500 mt-0.5">OTP expires {formatDate(l.otpExpiresAt)}</div>
                  )}
                </div>
                <button className="btn-primary" onClick={() => { setConfirming(l); setOtp(''); }}>
                  <ShieldCheck size={14} /> Confirm with OTP
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <div className="px-4 py-3 border-b border-slate-200 font-medium text-slate-800">
          Confirmed ({completed.length})
        </div>
        {completed.length === 0 ? (
          <EmptyState icon={Lock} title="No confirmed locks yet" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {completed.map((l) => (
              <li key={l.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-slate-800">{l.supplierName}</div>
                  <div className="text-xs text-slate-500">
                    {monthLabel(l.month)} {l.year} · Locked {l.lockedAt ? formatDate(l.lockedAt) : ''}
                  </div>
                </div>
                <span className="badge-green">Locked</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Modal
        open={!!confirming}
        onClose={() => setConfirming(null)}
        title="Confirm ledger lock"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setConfirming(null)} disabled={busy}>Cancel</button>
            <button className="btn-primary" onClick={submitConfirm} disabled={busy}>
              {busy ? 'Confirming…' : 'Confirm'}
            </button>
          </>
        }
      >
        {confirming && (
          <>
            <p className="text-sm text-slate-600 mb-3">
              Enter the OTP shared by the shopkeeper to confirm the lock for{' '}
              <strong>{monthLabel(confirming.month)} {confirming.year}</strong>.
            </p>
            <label className="label">OTP</label>
            <input
              className="input text-center tracking-[0.3em] text-lg"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              maxLength={6}
              inputMode="numeric"
              placeholder="000000"
            />
          </>
        )}
      </Modal>
    </>
  );
}
