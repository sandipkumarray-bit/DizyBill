import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Wallet, Hourglass, FileText, Users, AlertTriangle, Plus } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { FullPageSpinner } from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import { dashboardApi } from '../../api/dashboard.js';
import { formatCurrency, formatDate, daysUntil } from '../../utils/format.js';
import toast from 'react-hot-toast';
import { apiErrorMessage } from '../../api/client.js';

const chartColors = ['#2563eb', '#f97316', '#10b981', '#a855f7', '#f43f5e'];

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

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [trend, setTrend] = useState([]);
  const [supplierSpend, setSupplierSpend] = useState([]);
  const [productSpend, setProductSpend] = useState([]);
  const [dues, setDues] = useState([]);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [s, t, ss, ps, du] = await Promise.all([
          dashboardApi.summary(),
          dashboardApi.monthlyTrend(6),
          dashboardApi.supplierSpend(5),
          dashboardApi.productSpend(5),
          dashboardApi.upcomingDues(7),
        ]);
        if (!active) return;
        setSummary(s);
        setTrend(t || []);
        setSupplierSpend(ss || []);
        setProductSpend(ps || []);
        setDues(du || []);
      } catch (err) {
        toast.error(apiErrorMessage(err, 'Failed to load dashboard'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  if (loading) return <FullPageSpinner />;

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="A real-time view of your purchases, dues and top suppliers."
        actions={
          <Link to="/bills/new" className="btn-primary">
            <Plus size={16} /> Add bill
          </Link>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="This month spend" value={formatCurrency(summary?.currentMonthSpend)} icon={Wallet} accent="primary" />
        <KpiCard label="Outstanding dues" value={formatCurrency(summary?.totalOutstanding)} icon={Hourglass} accent="rose" />
        <KpiCard label="Total bills" value={summary?.totalBills ?? 0} icon={FileText} accent="green" />
        <KpiCard label="Suppliers" value={summary?.totalSuppliers ?? 0} icon={Users} accent="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-6">
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-800">Monthly expenditure</h3>
            <span className="text-xs text-slate-500">Last 6 months</span>
          </div>
          <div className="h-64 mt-4">
            {trend.length === 0 ? (
              <EmptyState title="No purchases yet" description="Add a bill to see your trend." />
            ) : (
              <ResponsiveContainer>
                <AreaChart data={trend} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="spend" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={12} />
                  <YAxis stroke="#64748b" fontSize={12} tickFormatter={(v) => `₹${v / 1000}k`} />
                  <Tooltip formatter={(v) => formatCurrency(v)} />
                  <Area type="monotone" dataKey="total" stroke="#2563eb" fill="url(#spend)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-800">Top suppliers</h3>
            <Link to="/suppliers" className="text-xs text-primary-700 inline-flex items-center gap-1">
              View all <ArrowUpRight size={12} />
            </Link>
          </div>
          <div className="h-64 mt-4">
            {supplierSpend.length === 0 ? (
              <EmptyState title="No data yet" />
            ) : (
              <ResponsiveContainer>
                <BarChart data={supplierSpend} layout="vertical" margin={{ top: 4, right: 10, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" stroke="#64748b" fontSize={12} tickFormatter={(v) => `₹${v / 1000}k`} />
                  <YAxis type="category" dataKey="name" stroke="#64748b" fontSize={12} width={90} />
                  <Tooltip formatter={(v) => formatCurrency(v)} />
                  <Bar dataKey="totalSpend" radius={[0, 4, 4, 0]}>
                    {supplierSpend.map((_, i) => (
                      <Cell key={i} fill={chartColors[i % chartColors.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-6">
        <div className="card p-5">
          <h3 className="font-semibold text-slate-800">Top products</h3>
          <div className="mt-4 space-y-3">
            {productSpend.length === 0 && (
              <EmptyState title="No products purchased yet" />
            )}
            {productSpend.map((p, i) => (
              <div key={p.productName + i} className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-slate-700">{p.productName}</div>
                  <div className="text-xs text-slate-500">Qty: {p.totalQuantity}</div>
                </div>
                <div className="text-sm font-semibold text-slate-800">{formatCurrency(p.totalSpend)}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-800 flex items-center gap-2">
              <AlertTriangle size={16} className="text-amber-500" />
              Upcoming dues
            </h3>
            <span className="text-xs text-slate-500">Next 7 days</span>
          </div>
          <div className="mt-2 -mx-5">
            {dues.length === 0 ? (
              <EmptyState title="No upcoming dues" description="Bills due in the next 7 days will appear here." />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-default">
                  <thead>
                    <tr>
                      <th>Supplier</th>
                      <th>Due date</th>
                      <th>Days left</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dues.map((b) => {
                      const days = daysUntil(b.dueDate);
                      return (
                        <tr key={b.id}>
                          <td>{b.supplierName}</td>
                          <td>{formatDate(b.dueDate)}</td>
                          <td>
                            {days == null ? '—' : days < 0 ? (
                              <span className="badge-red">{Math.abs(days)} overdue</span>
                            ) : days <= 2 ? (
                              <span className="badge-yellow">{days} days</span>
                            ) : (
                              <span className="badge-gray">{days} days</span>
                            )}
                          </td>
                          <td>{formatCurrency(b.amountDue)}</td>
                          <td><StatusBadge status={b.paymentStatus} /></td>
                          <td className="text-right">
                            <Link to={`/bills/${b.id}`} className="text-primary-700 text-xs font-medium">View</Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
