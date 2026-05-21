import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Lock, RefreshCw, Copy } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { FullPageSpinner } from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { ledgerLocksApi } from '../../api/ledgerLocks.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatCurrency, formatDate } from '../../utils/format.js';
import { MONTH_OPTIONS } from '../../constants';

export default function LedgerLocksPage() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);

  async function load() {
    setLoading(true);
    try {
      const data = await ledgerLocksApi.mine();
      setItems(data || []);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to load locks'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function regen(id) {
    try {
      const res = await ledgerLocksApi.regenerateOtp(id);
      if (res?.otp) {
        await navigator.clipboard.writeText(res.otp).catch(() => {});
        toast.success(`New OTP: ${res.otp} (copied)`);
      } else {
        toast.success('OTP regenerated');
      }
      load();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to regenerate'));
    }
  }

  if (loading) return <FullPageSpinner />;

  function monthLabel(m) {
    return MONTH_OPTIONS.find((x) => x.value === m)?.label || m;
  }

  return (
    <>
      <PageHeader
        title="Ledger Locks"
        subtitle="Monthly reconciliations agreed with each supplier."
      />

      <div className="card">
        {items.length === 0 ? (
          <EmptyState
            icon={Lock}
            title="No locks yet"
            description="Go to a supplier and choose 'Lock month' to start a reconciliation."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-default">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Period</th>
                  <th>Total locked</th>
                  <th>Paid at lock</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((l) => (
                  <tr key={l.id}>
                    <td className="font-medium text-slate-800">{l.supplierName}</td>
                    <td>{monthLabel(l.month)} {l.year}</td>
                    <td>{formatCurrency(l.totalLocked)}</td>
                    <td>{formatCurrency(l.totalPaidAtLock)}</td>
                    <td>
                      {l.isLocked ? (
                        <span className="badge-green">Locked {l.lockedAt && `· ${formatDate(l.lockedAt)}`}</span>
                      ) : (
                        <div className="flex flex-col gap-1">
                          <span className="badge-yellow">Awaiting supplier</span>
                          <span className="text-[10px] text-slate-500">
                            Shopkeeper: {l.shopkeeperConfirmed ? '✓' : '—'} ·
                            Supplier: {l.supplierConfirmed ? '✓' : '—'}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="text-right">
                      {!l.isLocked && (
                        <button
                          className="text-xs text-primary-700 font-medium inline-flex items-center gap-1"
                          onClick={() => regen(l.id)}
                        >
                          <RefreshCw size={12} /> Regenerate OTP
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
