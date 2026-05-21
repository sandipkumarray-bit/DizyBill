import { useEffect, useMemo, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Trash2, ArrowLeft } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { supplierLinksApi } from '../../api/supplierLinks.js';
import { digitalInvoicesApi } from '../../api/digitalInvoices.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatCurrency, toIsoDateInputValue } from '../../utils/format.js';

export default function SendInvoicePage() {
  const navigate = useNavigate();
  const [shopkeepers, setShopkeepers] = useState([]);

  const { register, control, handleSubmit, watch, formState: { isSubmitting } } = useForm({
    defaultValues: {
      shopkeeperUserId: '',
      billNumber: '',
      billDate: toIsoDateInputValue(new Date()),
      dueDate: '',
      taxAmount: 0,
      discountAmount: 0,
      notes: '',
      items: [{ productName: '', unit: '', quantity: 1, unitPrice: 0 }],
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });

  const items = watch('items');
  const taxAmount = watch('taxAmount');
  const discountAmount = watch('discountAmount');

  useEffect(() => {
    supplierLinksApi.my()
      .then((data) => {
        setShopkeepers(
          (data || []).filter((l) => l.statusName === 'Active').map((l) => ({
            id: l.shopkeeperUserId,
            shopName: l.shopkeeperShopName,
            name: l.shopkeeperUserName,
          }))
        );
      })
      .catch(() => {});
  }, []);

  const subTotal = useMemo(
    () => (items || []).reduce((s, i) => s + (Number(i.quantity) || 0) * (Number(i.unitPrice) || 0), 0),
    [items]
  );
  const total = Math.max(0, subTotal + (Number(taxAmount) || 0) - (Number(discountAmount) || 0));

  async function onSubmit(values) {
    if (!values.shopkeeperUserId) return toast.error('Pick a shopkeeper');
    const payload = {
      shopkeeperUserId: values.shopkeeperUserId,
      billNumber: values.billNumber,
      billDate: values.billDate ? new Date(values.billDate).toISOString() : new Date().toISOString(),
      dueDate: values.dueDate ? new Date(values.dueDate).toISOString() : null,
      taxAmount: Number(values.taxAmount) || 0,
      discountAmount: Number(values.discountAmount) || 0,
      notes: values.notes,
      items: (values.items || [])
        .filter((i) => i.productName && Number(i.quantity) > 0)
        .map((i) => ({
          productName: i.productName,
          unit: i.unit,
          quantity: Number(i.quantity),
          unitPrice: Number(i.unitPrice) || 0,
        })),
    };
    if (payload.items.length === 0) return toast.error('Add at least one item');
    try {
      await digitalInvoicesApi.create(payload);
      toast.success('Invoice sent to shopkeeper');
      navigate('/supplier/invoices');
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  }

  return (
    <>
      <PageHeader
        title="Send digital invoice"
        subtitle="Push an invoice directly into a linked shopkeeper's ledger."
        actions={<Link to="/supplier" className="btn-ghost"><ArrowLeft size={16} /> Back</Link>}
      />

      <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
        <div className="card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-3">
            <label className="label">Shopkeeper *</label>
            <select className="input" {...register('shopkeeperUserId', { required: true })}>
              <option value="">— Select shopkeeper —</option>
              {shopkeepers.map((s) => (
                <option key={s.id} value={s.id}>{s.shopName} ({s.name})</option>
              ))}
            </select>
            {shopkeepers.length === 0 && (
              <p className="text-xs text-slate-500 mt-1">
                No linked shopkeepers yet. <Link to="/supplier/find-shopkeepers" className="text-primary-700 hover:underline">Find shopkeepers →</Link>
              </p>
            )}
          </div>
          <div>
            <label className="label">Bill number</label>
            <input className="input" placeholder="Auto-generated if blank" {...register('billNumber')} />
          </div>
          <div>
            <label className="label">Bill date *</label>
            <input className="input" type="date" {...register('billDate', { required: true })} />
          </div>
          <div>
            <label className="label">Due date</label>
            <input className="input" type="date" {...register('dueDate')} />
          </div>
          <div>
            <label className="label">Tax (₹)</label>
            <input className="input" type="number" step="0.01" {...register('taxAmount')} />
          </div>
          <div>
            <label className="label">Discount (₹)</label>
            <input className="input" type="number" step="0.01" {...register('discountAmount')} />
          </div>
        </div>

        <div className="card">
          <div className="p-4 flex items-center justify-between border-b border-slate-200">
            <div className="font-medium text-slate-800">Items</div>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => append({ productName: '', unit: '', quantity: 1, unitPrice: 0 })}
            >
              <Plus size={14} /> Add item
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="table-default">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Unit</th>
                  <th>Qty</th>
                  <th>Unit price</th>
                  <th>Total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fields.map((f, idx) => {
                  const qty = Number(items?.[idx]?.quantity) || 0;
                  const price = Number(items?.[idx]?.unitPrice) || 0;
                  return (
                    <tr key={f.id}>
                      <td>
                        <input className="input min-w-[180px]" {...register(`items.${idx}.productName`, { required: true })} />
                      </td>
                      <td><input className="input w-20" {...register(`items.${idx}.unit`)} /></td>
                      <td><input className="input w-24" type="number" step="0.001" {...register(`items.${idx}.quantity`)} /></td>
                      <td><input className="input w-28" type="number" step="0.01" {...register(`items.${idx}.unitPrice`)} /></td>
                      <td className="font-medium">{formatCurrency(qty * price)}</td>
                      <td className="text-right">
                        {fields.length > 1 && (
                          <button type="button" className="text-rose-600" onClick={() => remove(idx)}>
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="p-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label">Notes</label>
              <textarea rows={2} className="input" {...register('notes')} />
            </div>
            <div className="text-sm space-y-1 sm:text-right">
              <div className="flex justify-between sm:justify-end gap-6">
                <span className="text-slate-500">Sub-total</span>
                <span>{formatCurrency(subTotal)}</span>
              </div>
              <div className="flex justify-between sm:justify-end gap-6">
                <span className="text-slate-500">Tax</span>
                <span>{formatCurrency(Number(taxAmount) || 0)}</span>
              </div>
              <div className="flex justify-between sm:justify-end gap-6">
                <span className="text-slate-500">Discount</span>
                <span>-{formatCurrency(Number(discountAmount) || 0)}</span>
              </div>
              <div className="flex justify-between sm:justify-end gap-6 font-semibold text-base text-slate-800 border-t border-slate-200 pt-2 mt-2">
                <span>Total</span>
                <span>{formatCurrency(total)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Link to="/supplier" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Sending…' : 'Send invoice'}
          </button>
        </div>
      </form>
    </>
  );
}
