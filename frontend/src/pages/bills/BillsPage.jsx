import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Search, Receipt, Filter, ChevronLeft, ChevronRight, X, Download } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { FullPageSpinner, InlineSpinner } from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import { billsApi } from '../../api/bills.js';
import { suppliersApi } from '../../api/suppliers.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatCurrency, formatDate } from '../../utils/format.js';
import { PAYMENT_STATUS_LABEL } from '../../constants';

const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 0, label: PAYMENT_STATUS_LABEL[0] },
  { value: 1, label: PAYMENT_STATUS_LABEL[1] },
  { value: 2, label: PAYMENT_STATUS_LABEL[2] },
  { value: 3, label: PAYMENT_STATUS_LABEL[3] },
];

export default function BillsPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [suppliers, setSuppliers] = useState([]);
  const [page, setPage] = useState(1);
  const [pageData, setPageData] = useState({ items: [], totalCount: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true); else setLoading(true);
    try {
      const params = { page, pageSize: PAGE_SIZE };
      if (search.trim()) params.search = search.trim();
      if (supplierId) params.supplierId = supplierId;
      if (status !== '') params.status = status;
      if (from) params.from = from;
      if (to) params.to = to;
      const data = await billsApi.list(params);
      setPageData(data || { items: [], totalCount: 0, totalPages: 1 });
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to load bills'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, search, supplierId, status, from, to]);

  useEffect(() => {
    suppliersApi.list()
      .then((list) => setSuppliers(list || []))
      .catch(() => {});
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleExportCsv() {
    try {
      // Fetch every row that matches current filters — not just the current page
      const params = { page: 1, pageSize: 5000 };
      if (search.trim()) params.search = search.trim();
      if (supplierId) params.supplierId = supplierId;
      if (status !== '') params.status = status;
      if (from) params.from = from;
      if (to) params.to = to;
      const data = await billsApi.list(params);
      const rows = data?.items || [];
      if (!rows.length) { toast('No bills to export.', { icon: 'ℹ️' }); return; }

      const { downloadCsv } = await import('../../utils/csv.js');
      downloadCsv(
        rows,
        [
          { key: 'billNumber',    header: 'Bill #' },
          { key: 'supplierName',  header: 'Supplier' },
          { key: 'billDate',      header: 'Bill date',  format: (v) => v ? new Date(v).toISOString().slice(0, 10) : '' },
          { key: 'dueDate',       header: 'Due date',   format: (v) => v ? new Date(v).toISOString().slice(0, 10) : '' },
          { key: 'totalAmount',   header: 'Total' },
          { key: 'amountPaid',    header: 'Paid' },
          { key: 'amountDue',     header: 'Balance' },
          { key: 'paymentStatus', header: 'Status',     format: (v) => PAYMENT_STATUS_LABEL[v] ?? '' },
        ],
        `bills-${new Date().toISOString().slice(0, 10)}`,
      );
      toast.success(`Exported ${rows.length} bills.`);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'CSV export failed'));
    }
  }

  function clearFilters() {
    setSearch('');
    setSupplierId('');
    setStatus('');
    setFrom('');
    setTo('');
    setPage(1);
  }

  const hasFilters = !!search || !!supplierId || status !== '' || !!from || !!to;

  if (loading) return <FullPageSpinner />;

  return (
    <>
      <PageHeader
        title="Bills"
        subtitle="All supplier invoices in one place."
        actions={
          <>
            <button type="button" className="btn-secondary" onClick={handleExportCsv}>
              <Download size={16} /> Export CSV
            </button>
            <Link to="/bills/new" className="btn-primary">
              <Plus size={16} /> Add bill
            </Link>
          </>
        }
      />

      <div className="card">
        <div className="p-4 border-b border-slate-200 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                className="input pl-9"
                placeholder="Search by bill number, supplier, notes…"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <button
              type="button"
              className={`btn-secondary ${showFilters ? 'bg-slate-100' : ''}`}
              onClick={() => setShowFilters((v) => !v)}
            >
              <Filter size={16} /> Filters
              {hasFilters && <span className="badge-blue ml-1">on</span>}
            </button>
            {hasFilters && (
              <button className="btn-ghost" onClick={clearFilters} type="button">
                <X size={14} /> Clear
              </button>
            )}
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              <div>
                <label className="label">Supplier</label>
                <select
                  className="input"
                  value={supplierId}
                  onChange={(e) => { setSupplierId(e.target.value); setPage(1); }}
                >
                  <option value="">All suppliers</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Status</label>
                <select
                  className="input"
                  value={status}
                  onChange={(e) => { setStatus(e.target.value); setPage(1); }}
                >
                  {STATUS_OPTIONS.map((o) => (
                    <option key={o.label} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">From</label>
                <input
                  type="date"
                  className="input"
                  value={from}
                  onChange={(e) => { setFrom(e.target.value); setPage(1); }}
                />
              </div>
              <div>
                <label className="label">To</label>
                <input
                  type="date"
                  className="input"
                  value={to}
                  onChange={(e) => { setTo(e.target.value); setPage(1); }}
                />
              </div>
            </div>
          )}
        </div>

        {refreshing && (
          <div className="px-4 py-2 text-xs text-slate-500 flex items-center gap-2 border-b border-slate-100">
            <InlineSpinner /> Refreshing…
          </div>
        )}

        {pageData.items.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No bills found"
            description={hasFilters ? 'Try adjusting your filters.' : 'Start by recording your first supplier bill.'}
            action={!hasFilters && (
              <Link to="/bills/new" className="btn-primary">
                <Plus size={16} /> Add bill
              </Link>
            )}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table-default">
                <thead>
                  <tr>
                    <th>Bill #</th>
                    <th>Supplier</th>
                    <th>Date</th>
                    <th>Due</th>
                    <th>Total</th>
                    <th>Paid</th>
                    <th>Balance</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageData.items.map((b) => (
                    <tr
                      key={b.id}
                      className="cursor-pointer"
                      onClick={() => navigate(`/bills/${b.id}`)}
                    >
                      <td className="font-medium text-slate-800">{b.billNumber || '—'}</td>
                      <td>{b.supplierName}</td>
                      <td>{formatDate(b.billDate)}</td>
                      <td>{b.dueDate ? formatDate(b.dueDate) : '—'}</td>
                      <td>{formatCurrency(b.totalAmount)}</td>
                      <td>{formatCurrency(b.amountPaid)}</td>
                      <td>
                        {b.amountDue > 0 ? (
                          <span className="text-rose-600 font-medium">{formatCurrency(b.amountDue)}</span>
                        ) : (
                          <span className="text-slate-500">{formatCurrency(0)}</span>
                        )}
                      </td>
                      <td><StatusBadge status={b.paymentStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between p-3 border-t border-slate-200 text-sm text-slate-600">
              <div>
                Showing <strong>{(page - 1) * PAGE_SIZE + 1}</strong>–
                <strong>{Math.min(page * PAGE_SIZE, pageData.totalCount)}</strong>
                {' '}of <strong>{pageData.totalCount}</strong>
              </div>
              <div className="flex items-center gap-2">
                <button
                  className="btn-secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  type="button"
                >
                  <ChevronLeft size={16} /> Prev
                </button>
                <span className="px-2">Page {page} / {pageData.totalPages || 1}</span>
                <button
                  className="btn-secondary"
                  disabled={page >= (pageData.totalPages || 1)}
                  onClick={() => setPage((p) => p + 1)}
                  type="button"
                >
                  Next <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
