import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { FileBarChart, Download, RefreshCcw } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { FullPageSpinner, InlineSpinner } from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { reportsApi } from '../../api/reports.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatCurrency } from '../../utils/format.js';

const now = new Date();

export default function GstReportPage() {
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true); else setLoading(true);
    try {
      const data = await reportsApi.gstMonthly(year, month);
      setReport(data);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to load report'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [year, month]);

  useEffect(() => { load(); }, [load]);

  async function handleExportCsv() {
    if (!report?.supplierBreakdown?.length) {
      toast('Nothing to export for this month.', { icon: 'ℹ️' });
      return;
    }
    const { downloadCsv } = await import('../../utils/csv.js');
    downloadCsv(
      report.supplierBreakdown,
      [
        { key: 'supplierName', header: 'Supplier' },
        { key: 'gstNumber',    header: 'GSTIN' },
        { key: 'billCount',    header: 'Bills' },
        { key: 'taxableValue', header: 'Taxable value' },
        { key: 'taxAmount',    header: 'Tax' },
        { key: 'grossAmount',  header: 'Gross amount' },
      ],
      `gst-${year}-${String(month).padStart(2, '0')}`,
    );
    toast.success('Report exported.');
  }

  if (loading) return <FullPageSpinner />;

  return (
    <>
      <PageHeader
        title="GST monthly report"
        subtitle="Per-supplier breakdown of taxable value, tax and gross for the selected month."
        actions={
          <>
            <button className="btn-secondary" onClick={() => load(true)} disabled={refreshing}>
              {refreshing ? <InlineSpinner /> : <RefreshCcw size={16} />} Refresh
            </button>
            <button className="btn-primary" onClick={handleExportCsv}>
              <Download size={16} /> Export CSV
            </button>
          </>
        }
      />

      <div className="card p-4 mb-4">
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="label">Year</label>
            <select className="input" value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {Array.from({ length: 6 }, (_, i) => now.getFullYear() - i).map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Month</label>
            <select className="input" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
              {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].map((m, i) => (
                <option key={i + 1} value={i + 1}>{m}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {report && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            <Kpi label="Bills"           value={report.billCount} />
            <Kpi label="Taxable value"   value={formatCurrency(report.totalTaxableValue)} />
            <Kpi label="Total tax (GST)" value={formatCurrency(report.totalTaxAmount)} />
            <Kpi label="Gross amount"    value={formatCurrency(report.totalGrossAmount)} tone="primary" />
          </div>

          <div className="card">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-700">
                Supplier breakdown — {report.monthLabel}
              </h3>
              <span className="text-xs text-slate-500">
                {report.paidBillCount} paid · {report.unpaidBillCount} unpaid
              </span>
            </div>
            {(!report.supplierBreakdown || report.supplierBreakdown.length === 0) ? (
              <EmptyState
                icon={FileBarChart}
                title="No bills this month"
                message="Add some bills or pick a different month."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                    <tr>
                      <th className="px-4 py-2 text-left">Supplier</th>
                      <th className="px-4 py-2 text-left">GSTIN</th>
                      <th className="px-4 py-2 text-right">Bills</th>
                      <th className="px-4 py-2 text-right">Taxable</th>
                      <th className="px-4 py-2 text-right">Tax</th>
                      <th className="px-4 py-2 text-right">Gross</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {report.supplierBreakdown.map((s) => (
                      <tr key={s.supplierId} className="hover:bg-slate-50">
                        <td className="px-4 py-2 font-medium text-slate-800">{s.supplierName}</td>
                        <td className="px-4 py-2 text-slate-500">{s.gstNumber || '—'}</td>
                        <td className="px-4 py-2 text-right">{s.billCount}</td>
                        <td className="px-4 py-2 text-right">{formatCurrency(s.taxableValue)}</td>
                        <td className="px-4 py-2 text-right">{formatCurrency(s.taxAmount)}</td>
                        <td className="px-4 py-2 text-right font-semibold">{formatCurrency(s.grossAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50 text-sm font-semibold">
                    <tr>
                      <td className="px-4 py-2" colSpan={2}>Total</td>
                      <td className="px-4 py-2 text-right">{report.billCount}</td>
                      <td className="px-4 py-2 text-right">{formatCurrency(report.totalTaxableValue)}</td>
                      <td className="px-4 py-2 text-right">{formatCurrency(report.totalTaxAmount)}</td>
                      <td className="px-4 py-2 text-right">{formatCurrency(report.totalGrossAmount)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}

function Kpi({ label, value, tone = 'gray' }) {
  const toneClass = tone === 'primary'
    ? 'border-primary-200 bg-primary-50 text-primary-800'
    : 'border-slate-200 bg-white text-slate-700';
  return (
    <div className={`card p-4 ${toneClass}`}>
      <div className="text-xs uppercase tracking-wide opacity-70">{label}</div>
      <div className="text-xl font-bold mt-1">{value}</div>
    </div>
  );
}
