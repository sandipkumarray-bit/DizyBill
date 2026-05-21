import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal.jsx';
import { productsApi } from '../../api/products.js';
import { apiErrorMessage } from '../../api/client.js';

const empty = {
  name: '',
  sku: '',
  category: '',
  unit: '',
  stockQuantity: 0,
  reorderLevel: 0,
  lastPurchasePrice: '',
  sellingPrice: 0,
};

export default function ProductFormModal({ open, product, onCancel, onSaved }) {
  const isEdit = !!product;
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    defaultValues: empty,
  });

  useEffect(() => {
    reset(
      product
        ? {
            ...empty,
            ...product,
            lastPurchasePrice: product.lastPurchasePrice ?? '',
          }
        : empty
    );
  }, [product, reset, open]);

  async function onSubmit(values) {
    const payload = {
      ...values,
      stockQuantity: Number(values.stockQuantity) || 0,
      reorderLevel: Number(values.reorderLevel) || 0,
      sellingPrice: Number(values.sellingPrice) || 0,
      lastPurchasePrice: values.lastPurchasePrice === '' || values.lastPurchasePrice == null
        ? null
        : Number(values.lastPurchasePrice),
    };
    try {
      if (isEdit) {
        await productsApi.update(product.id, payload);
        toast.success('Product updated');
      } else {
        await productsApi.create(payload);
        toast.success('Product added');
      }
      onSaved?.();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Save failed'));
    }
  }

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={isEdit ? 'Edit product' : 'Add product'}
      size="lg"
      footer={
        <>
          <button className="btn-secondary" onClick={onCancel} disabled={isSubmitting}>Cancel</button>
          <button className="btn-primary" onClick={handleSubmit(onSubmit)} disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : isEdit ? 'Save changes' : 'Add product'}
          </button>
        </>
      }
    >
      <form className="grid grid-cols-1 sm:grid-cols-2 gap-3" onSubmit={handleSubmit(onSubmit)}>
        <div className="sm:col-span-2">
          <label className="label">Product name *</label>
          <input className="input" {...register('name', { required: 'Required' })} />
          {errors.name && <div className="form-error">{errors.name.message}</div>}
        </div>
        <div>
          <label className="label">SKU / code</label>
          <input className="input" {...register('sku')} />
        </div>
        <div>
          <label className="label">Category</label>
          <input className="input" placeholder="e.g. Rice, Soaps" {...register('category')} />
        </div>
        <div>
          <label className="label">Unit</label>
          <input className="input" placeholder="kg, pcs, ltr" {...register('unit')} />
        </div>
        <div>
          <label className="label">Selling price (₹)</label>
          <input className="input" type="number" step="0.01" {...register('sellingPrice', { min: 0 })} />
        </div>
        <div>
          <label className="label">Stock quantity</label>
          <input className="input" type="number" step="0.001" {...register('stockQuantity', { min: 0 })} />
        </div>
        <div>
          <label className="label">Reorder level</label>
          <input className="input" type="number" step="0.001" {...register('reorderLevel', { min: 0 })} />
        </div>
        <div>
          <label className="label">Last purchase price (₹)</label>
          <input className="input" type="number" step="0.01" placeholder="optional" {...register('lastPurchasePrice')} />
        </div>
      </form>
    </Modal>
  );
}
