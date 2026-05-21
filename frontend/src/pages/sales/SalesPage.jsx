import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, ShoppingCart, Trash2 } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { FullPageSpinner } from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { salesApi } from '../../api/sales.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatCurrency, formatDate } from '../../utils/format.js';
import { PAYMENT_METHOD_LABEL } from '../../constants';

export default function SalesPage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ items: [], totalCount: 0, page: 1, pageSize: 20, totalPages: 1 });
  const [page, setPage] = useState(1);

  async function load(pg = page) {
    setLoading(true);
    try {
      const res = await salesApi.list({ page: pg, pageSize: 20 });
      setData(res || { items: [] });
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to load sales'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(page); /* eslint-disable-line */ }, [page]);

  async function handleDelete(id) {
    if (!window.confirm('Delete this sale? Stock will be restored.')) return;
    try {
      await salesApi.remove(id);
      toast.success('Sale deleted, stock restored');
      load(page);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Delete failed'));
    }
  }

  if (loading) return <FullPageSpinner />;

  return (
    <>
      <PageHeader
        title="Sales"
        subtitle="Record customer sales and decrement product stock."
        actions={
          <Link to="/sales/new" className="btn-primary">
            <Plus size={16} /> New sale
          </Link>
        }
      />

      <div className="card">
        {data.items.length === 0 ? (
          <EmptyState
            icon={ShoppingCart}
            title="No sales yet"
            description="Record your first sale to start tracking revenue."
            action={
              <Link to="/sales/new" className="btn-primary">
                <Plus size={16} /> New sale
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-default">
              <thead>
                <tr>
                  <th>Sale #</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th>Method</th>
                  <th>Total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((s) => (
                  <tr key={s.id}>
                    <td className="font-medium text-slate-800">{s.saleNumber}</td>
                    <td>{formatDate(s.saleDate)}</td>
                    <td>{s.customerName || '—'}</td>
                    <td>{s.itemCount}</td>
                    <td>{s.paymentMethodName || PAYMENT_METHOD_LABEL[s.paymentMethod] || s.paymentMethod}</td>
                    <td className="font-medium">{formatCurrency(s.totalAmount)}</td>
                    <td className="text-right">
                      <button
                        className="text-rose-600 text-xs font-medium inline-flex items-center gap-1"
                        onClick={() => handleDelete(s.id)}
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.totalPages > 1 && (
              <div className="flex items-center justify-between p-4 text-sm">
                <div className="text-slate-500">
                  Page {data.page} of {data.totalPages} · {data.totalCount} sales
                </div>
                <div className="space-x-2">
                  <button
                    className="btn-secondary"
                    disabled={!data.hasPrevious}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <button
                    className="btn-secondary"
                    disabled={!data.hasNext}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
