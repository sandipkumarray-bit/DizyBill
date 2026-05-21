import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Send, Search } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { FullPageSpinner } from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { digitalInvoicesApi } from '../../api/digitalInvoices.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatCurrency, formatDate } from '../../utils/format.js';

export default function SentInvoicesPage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ items: [], totalCount: 0, page: 1, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  async function load(pg = page, q = search) {
    setLoading(true);
    try {
      const res = await digitalInvoicesApi.list({ page: pg, pageSize: 20, search: q || undefined });
      setData(res || { items: [] });
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(page, search); /* eslint-disable-line */ }, [page]);

  function onSearch(e) {
    e.preventDefault();
    setPage(1);
    load(1, search);
  }

  if (loading) return <FullPageSpinner />;

  return (
    <>
      <PageHeader
        title="Sent invoices"
        subtitle="Digital invoices you have pushed into shopkeeper ledgers."
        actions={
          <Link to="/supplier/send-invoice" className="btn-primary">
            <Send size={16} /> New invoice
          </Link>
        }
      />

      <div className="card">
        <div className="p-4 border-b border-slate-200">
          <form onSubmit={onSearch} className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              className="input pl-9"
              placeholder="Search by bill number…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </form>
        </div>
        {data.items.length === 0 ? (
          <EmptyState
            icon={Send}
            title="No invoices sent yet"
            description="Send your first digital invoice."
            action={
              <Link to="/supplier/send-invoice" className="btn-primary">
                <Send size={16} /> New invoice
              </Link>
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table-default">
                <thead>
                  <tr>
                    <th>Bill #</th>
                    <th>Shopkeeper</th>
                    <th>Date</th>
                    <th>Due</th>
                    <th>Total</th>
                    <th>Paid</th>
                    <th>Outstanding</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((b) => (
                    <tr key={b.id}>
                      <td className="font-medium text-slate-800">{b.billNumber}</td>
                      <td>{b.shopkeeperShopName}</td>
                      <td>{formatDate(b.billDate)}</td>
                      <td>{b.dueDate ? formatDate(b.dueDate) : '—'}</td>
                      <td>{formatCurrency(b.totalAmount)}</td>
                      <td>{formatCurrency(b.amountPaid)}</td>
                      <td className={b.amountDue > 0 ? 'text-rose-600 font-medium' : ''}>
                        {formatCurrency(b.amountDue)}
                      </td>
                      <td>
                        <span className={`badge ${b.paymentStatusName === 'Paid' ? 'badge-green' : b.paymentStatusName === 'PartiallyPaid' ? 'badge-yellow' : 'badge-red'}`}>
                          {b.paymentStatusName}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.totalPages > 1 && (
              <div className="flex items-center justify-between p-4 text-sm">
                <div className="text-slate-500">
                  Page {data.page} of {data.totalPages} · {data.totalCount} invoices
                </div>
                <div className="space-x-2">
                  <button className="btn-secondary" disabled={!data.hasPrevious} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                    Previous
                  </button>
                  <button className="btn-secondary" disabled={!data.hasNext} onClick={() => setPage((p) => p + 1)}>
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
