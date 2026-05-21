import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Pencil, Trash2, Phone, Mail, MapPin, BadgeInfo, Lock } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { FullPageSpinner } from '../../components/ui/Spinner.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import SupplierFormModal from './SupplierFormModal.jsx';
import LockMonthModal from '../locks/LockMonthModal.jsx';
import { suppliersApi } from '../../api/suppliers.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatCurrency, formatDate } from '../../utils/format.js';

export default function SupplierDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [supplier, setSupplier] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [lockOpen, setLockOpen] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const data = await suppliersApi.get(id);
      setSupplier(data);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to load supplier'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [id]);

  async function handleDelete() {
    setDeleting(true);
    try {
      await suppliersApi.remove(id);
      toast.success('Supplier deleted');
      navigate('/suppliers');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Delete failed'));
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  if (loading) return <FullPageSpinner />;
  if (!supplier) return null;

  return (
    <>
      <PageHeader
        title={supplier.name}
        subtitle={supplier.category || 'Supplier details'}
        actions={
          <>
            <Link to="/suppliers" className="btn-secondary"><ArrowLeft size={16} /> Back</Link>
            <button className="btn-secondary" onClick={() => setEditOpen(true)}><Pencil size={16} /> Edit</button>
            <button className="btn-danger" onClick={() => setConfirmDelete(true)}><Trash2 size={16} /> Delete</button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="card p-5 space-y-3 text-sm">
          {supplier.contactPerson && (
            <div className="flex items-start gap-2 text-slate-600">
              <BadgeInfo size={16} className="mt-0.5 text-slate-400" />
              <span>{supplier.contactPerson}</span>
            </div>
          )}
          <div className="flex items-start gap-2 text-slate-600">
            <Phone size={16} className="mt-0.5 text-slate-400" />
            <span>{supplier.phoneNumber}</span>
          </div>
          {supplier.email && (
            <div className="flex items-start gap-2 text-slate-600">
              <Mail size={16} className="mt-0.5 text-slate-400" />
              <span>{supplier.email}</span>
            </div>
          )}
          {supplier.address && (
            <div className="flex items-start gap-2 text-slate-600">
              <MapPin size={16} className="mt-0.5 text-slate-400" />
              <span>{supplier.address}</span>
            </div>
          )}
          {supplier.gstNumber && (
            <div className="text-slate-600"><span className="text-slate-400 mr-2">GST</span>{supplier.gstNumber}</div>
          )}
          {supplier.notes && (
            <div className="pt-3 border-t border-slate-100 text-slate-600 whitespace-pre-wrap">{supplier.notes}</div>
          )}
        </div>

        <div className="card p-5">
          <div className="text-sm font-medium text-slate-500">Total spend</div>
          <div className="text-3xl font-semibold text-slate-800 mt-1">{formatCurrency(supplier.totalSpend)}</div>
          <div className="mt-4 text-sm text-slate-500">Outstanding</div>
          <div className={`text-2xl font-semibold mt-1 ${supplier.totalOutstanding > 0 ? 'text-rose-600' : 'text-slate-800'}`}>
            {formatCurrency(supplier.totalOutstanding)}
          </div>
          <div className="mt-4 text-sm text-slate-500">Total bills</div>
          <div className="text-xl font-semibold text-slate-800 mt-1">{supplier.totalBills || 0}</div>
        </div>

        <div className="card p-5 lg:col-span-1">
          <div className="font-semibold text-slate-800">Quick actions</div>
          <div className="mt-3 space-y-2">
            <Link
              to={`/bills/new?supplierId=${supplier.id}`}
              className="btn-primary w-full"
            >
              New bill for this supplier
            </Link>
            <Link
              to={`/bills?supplierId=${supplier.id}`}
              className="btn-secondary w-full"
            >
              View all bills
            </Link>
            <button
              type="button"
              className="btn-secondary w-full"
              onClick={() => setLockOpen(true)}
            >
              <Lock size={14} /> Lock a month
            </button>
          </div>
        </div>
      </div>

      <div className="card mt-6">
        <div className="px-5 py-3 border-b border-slate-200 font-semibold text-slate-800">Recent bills</div>
        {(supplier.recentBills || []).length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No bills yet for this supplier.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-default">
              <thead>
                <tr>
                  <th>Bill #</th>
                  <th>Date</th>
                  <th>Total</th>
                  <th>Due</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {supplier.recentBills.map((b) => (
                  <tr key={b.id}>
                    <td className="font-medium text-slate-700">{b.billNumber}</td>
                    <td>{formatDate(b.billDate)}</td>
                    <td>{formatCurrency(b.totalAmount)}</td>
                    <td>{formatCurrency(b.amountDue)}</td>
                    <td><StatusBadge status={b.paymentStatus} /></td>
                    <td className="text-right">
                      <Link to={`/bills/${b.id}`} className="text-primary-700 text-xs font-medium">View</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <SupplierFormModal
        open={editOpen}
        supplier={supplier}
        onCancel={() => setEditOpen(false)}
        onSaved={() => { setEditOpen(false); load(); }}
      />
      <ConfirmDialog
        open={confirmDelete}
        title="Delete supplier?"
        description="This supplier will be moved to trash. Open bills must be settled first."
        danger
        confirmLabel="Delete"
        loading={deleting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
      />
      <LockMonthModal
        open={lockOpen}
        supplierId={supplier.id}
        supplierName={supplier.name}
        onCancel={() => setLockOpen(false)}
        onSubmitted={() => {}}
      />
    </>
  );
}
