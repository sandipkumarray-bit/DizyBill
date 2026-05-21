import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FileText, Store, Send, Wallet, Hourglass, AlertTriangle } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { FullPageSpinner } from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { supplierDashboardApi } from '../../api/supplierDashboard.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatCurrency } from '../../utils/format.js';

function KpiCard({ label, value, icon: Icon, accent = 'primary' }) {
  const accents = {
    primary: 'bg-primary-50 text-primary-700',
    green: 'bg-green-50 text-green-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
  };
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium text-slate-500">{label}</div>
        <div className={`w-9 h-9 rounded-lg grid place-items-center ${accents[accent]}`}>
          <Icon size={18} />
        </div>
      </div>
      <div className="mt-2 text-2xl font-semibold text-slate-800">{value}</div>
    </div>
  );
}

export default function SupplierHomePage() {
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const s = await supplierDashboardApi.summary();
        setSummary(s);
      } catch (err) {
        toast.error(apiErrorMessage(err, 'Failed to load supplier dashboard'));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <FullPageSpinner />;
  if (!summary) return null;

  const onTimePct = Math.round((summary.onTimePaymentRate || 0) * 100);

  return (
    <>
      <PageHeader
        title="Supplier dashboard"
        subtitle="Your invoicing footprint across all linked shopkeepers."
        actions={
          <>
            <Link to="/supplier/send-invoice" className="btn-primary">
              <Send size={16} /> Send invoice
            </Link>
            <Link to="/supplier/find-shopkeepers" className="btn-secondary">
              <Store size={16} /> Find shopkeepers
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <KpiCard label="Total invoiced" value={formatCurrency(summary.totalInvoiced)} icon={FileText} accent="primary" />
        <KpiCard label="Collected" value={formatCurrency(summary.totalCollected)} icon={Wallet} accent="green" />
        <KpiCard label="Outstanding" value={formatCurrency(summary.totalOutstanding)} icon={Hourglass} accent="amber" />
        <KpiCard label="On-time rate" value={`${onTimePct}%`} icon={AlertTriangle} accent="rose" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <KpiCard label="Linked shopkeepers" value={summary.linkedShopkeepers} icon={Store} />
        <KpiCard label="Pending requests" value={summary.pendingLinkRequests} icon={Send} accent="amber" />
        <KpiCard label="Invoices sent" value={summary.invoicesSent} icon={FileText} accent="green" />
        <KpiCard label="This month" value={formatCurrency(summary.thisMonthInvoiced)} icon={Wallet} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-4 lg:col-span-2">
          <div className="font-medium text-slate-800 mb-3">Monthly invoiced vs. collected</div>
          {(summary.monthlyTrend || []).length === 0 ? (
            <EmptyState title="No data yet" />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip formatter={(v) => formatCurrency(v)} />
                  <Legend />
                  <Bar dataKey="invoiced" name="Invoiced" fill="#0ea5e9" />
                  <Bar dataKey="collected" name="Collected" fill="#10b981" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="px-4 py-3 border-b border-slate-200 font-medium text-slate-800">Top shopkeepers</div>
          {(summary.topShopkeepers || []).length === 0 ? (
            <EmptyState title="No invoices yet" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {summary.topShopkeepers.map((s) => (
                <li key={s.shopkeeperUserId} className="p-3 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium text-slate-800">{s.shopName}</div>
                    <div className="text-xs text-slate-500">{s.invoiceCount} invoices</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-slate-800">{formatCurrency(s.totalInvoiced)}</div>
                    {s.outstanding > 0 && (
                      <div className="text-xs text-rose-600">Outstanding {formatCurrency(s.outstanding)}</div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
