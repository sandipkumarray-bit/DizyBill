import { useEffect, useMemo, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Trash2, ArrowLeft } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { productsApi } from '../../api/products.js';
import { salesApi } from '../../api/sales.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatCurrency, formatNumber, toIsoDateInputValue } from '../../utils/format.js';
import { PAYMENT_METHOD_OPTIONS, PAYMENT_METHOD } from '../../constants';

export default function SaleFormPage() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);

  const { register, control, handleSubmit, watch, setValue, formState: { isSubmitting } } = useForm({
    defaultValues: {
      saleDate: toIsoDateInputValue(new Date()),
      customerName: '',
      customerPhone: '',
      taxAmount: 0,
      discountAmount: 0,
      paymentMethod: PAYMENT_METHOD.CASH,
      notes: '',
      items: [{ productId: '', productName: '', unit: '', quantity: 1, unitPrice: 0 }],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const items = watch('items');
  const taxAmount = watch('taxAmount');
  const discountAmount = watch('discountAmount');

  useEffect(() => {
    productsApi.list().then(setProducts).catch(() => {});
  }, []);

  const subTotal = useMemo(
    () => (items || []).reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.unitPrice) || 0), 0),
    [items]
  );
  const total = Math.max(0, subTotal + (Number(taxAmount) || 0) - (Number(discountAmount) || 0));

  function applyProduct(idx, productId) {
    const p = products.find((x) => x.id === productId);
    if (!p) return;
    setValue(`items.${idx}.productName`, p.name);
    setValue(`items.${idx}.unit`, p.unit || '');
    setValue(`items.${idx}.unitPrice`, p.sellingPrice);
  }

  async function onSubmit(values) {
    const payload = {
      saleDate: values.saleDate ? new Date(values.saleDate).toISOString() : new Date().toISOString(),
      customerName: values.customerName,
      customerPhone: values.customerPhone,
      taxAmount: Number(values.taxAmount) || 0,
      discountAmount: Number(values.discountAmount) || 0,
      paymentMethod: Number(values.paymentMethod) || 0,
      notes: values.notes,
      items: (values.items || [])
        .filter((i) => i.productName && Number(i.quantity) > 0)
        .map((i) => ({
          productId: i.productId || null,
          productName: i.productName,
          unit: i.unit,
          quantity: Number(i.quantity),
          unitPrice: Number(i.unitPrice) || 0,
        })),
    };
    if (payload.items.length === 0) {
      return toast.error('Add at least one item');
    }
    try {
      await salesApi.create(payload);
      toast.success('Sale recorded');
      navigate('/sales');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Save failed'));
    }
  }

  return (
    <>
      <PageHeader
        title="New sale"
        subtitle="Records the transaction and decrements product stock."
        actions={<Link to="/sales" className="btn-ghost"><ArrowLeft size={16} /> Back</Link>}
      />

      <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
        <div className="card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="label">Date</label>
            <input className="input" type="date" {...register('saleDate')} />
          </div>
          <div>
            <label className="label">Customer name</label>
            <input className="input" placeholder="Walk-in" {...register('customerName')} />
          </div>
          <div>
            <label className="label">Customer phone</label>
            <input className="input" {...register('customerPhone')} />
          </div>
          <div>
            <label className="label">Payment method</label>
            <select className="input" {...register('paymentMethod', { valueAsNumber: true })}>
              {PAYMENT_METHOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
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
              onClick={() => append({ productId: '', productName: '', unit: '', quantity: 1, unitPrice: 0 })}
            >
              <Plus size={14} /> Add item
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="table-default">
              <thead>
                <tr>
                  <th>Product</th>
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
                        <select
                          className="input min-w-[200px]"
                          {...register(`items.${idx}.productId`)}
                          onChange={(e) => {
                            register(`items.${idx}.productId`).onChange(e);
                            applyProduct(idx, e.target.value);
                          }}
                        >
                          <option value="">— Custom item —</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({formatNumber(p.stockQuantity)} {p.unit || ''})
                            </option>
                          ))}
                        </select>
                        <input
                          className="input mt-2"
                          placeholder="Product name"
                          {...register(`items.${idx}.productName`)}
                        />
                      </td>
                      <td>
                        <input
                          className="input w-24"
                          type="number"
                          step="0.001"
                          {...register(`items.${idx}.quantity`)}
                        />
                      </td>
                      <td>
                        <input
                          className="input w-28"
                          type="number"
                          step="0.01"
                          {...register(`items.${idx}.unitPrice`)}
                        />
                      </td>
                      <td className="font-medium">{formatCurrency(qty * price)}</td>
                      <td className="text-right">
                        {fields.length > 1 && (
                          <button
                            type="button"
                            className="text-rose-600"
                            onClick={() => remove(idx)}
                          >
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
          <Link to="/sales" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Record sale'}
          </button>
        </div>
      </form>
    </>
  );
}
