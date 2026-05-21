import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal.jsx';
import { productsApi } from '../../api/products.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatNumber } from '../../utils/format.js';

export default function StockAdjustModal({ product, onCancel, onSaved }) {
  const open = !!product;
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { quantity: 0, reason: '' },
  });

  useEffect(() => { reset({ quantity: 0, reason: '' }); }, [product, reset]);

  async function onSubmit(values) {
    if (!product) return;
    const qty = Number(values.quantity);
    if (!qty) return toast.error('Quantity must be non-zero');
    try {
      await productsApi.adjustStock(product.id, { quantity: qty, reason: values.reason });
      toast.success('Stock adjusted');
      onSaved?.();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Adjustment failed'));
    }
  }

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={product ? `Adjust stock: ${product.name}` : 'Adjust stock'}
      footer={
        <>
          <button className="btn-secondary" onClick={onCancel} disabled={isSubmitting}>Cancel</button>
          <button className="btn-primary" onClick={handleSubmit(onSubmit)} disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Adjust'}
          </button>
        </>
      }
    >
      {product && (
        <div className="text-sm text-slate-600 mb-3">
          Current stock: <strong>{formatNumber(product.stockQuantity)} {product.unit || ''}</strong>
        </div>
      )}
      <form className="space-y-3" onSubmit={handleSubmit(onSubmit)}>
        <div>
          <label className="label">Change (use negative to decrease)</label>
          <input
            className="input"
            type="number"
            step="0.001"
            placeholder="e.g. 5 or -2"
            {...register('quantity', { required: 'Required' })}
          />
          {errors.quantity && <div className="form-error">{errors.quantity.message}</div>}
        </div>
        <div>
          <label className="label">Reason (optional)</label>
          <input className="input" placeholder="e.g. damaged, audit fix…" {...register('reason')} />
        </div>
      </form>
    </Modal>
  );
}
