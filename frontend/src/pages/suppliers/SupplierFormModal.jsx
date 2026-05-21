import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import Modal from '../../components/ui/Modal.jsx';
import { suppliersApi } from '../../api/suppliers.js';
import { apiErrorMessage } from '../../api/client.js';

const empty = {
  name: '',
  contactPerson: '',
  phoneNumber: '',
  email: '',
  address: '',
  gstNumber: '',
  category: '',
  notes: '',
};

export default function SupplierFormModal({ open, supplier, onCancel, onSaved }) {
  const isEdit = !!supplier;
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    defaultValues: empty,
  });

  useEffect(() => {
    reset(supplier ? { ...empty, ...supplier } : empty);
  }, [supplier, reset, open]);

  async function onSubmit(values) {
    try {
      if (isEdit) {
        await suppliersApi.update(supplier.id, values);
        toast.success('Supplier updated');
      } else {
        await suppliersApi.create(values);
        toast.success('Supplier added');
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
      title={isEdit ? 'Edit supplier' : 'Add supplier'}
      size="lg"
      footer={
        <>
          <button className="btn-secondary" onClick={onCancel} disabled={isSubmitting}>Cancel</button>
          <button className="btn-primary" onClick={handleSubmit(onSubmit)} disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : isEdit ? 'Save changes' : 'Add supplier'}
          </button>
        </>
      }
    >
      <form className="grid grid-cols-1 sm:grid-cols-2 gap-3" onSubmit={handleSubmit(onSubmit)}>
        <div className="sm:col-span-2">
          <label className="label">Supplier name *</label>
          <input className="input" {...register('name', { required: 'Required' })} />
          {errors.name && <div className="form-error">{errors.name.message}</div>}
        </div>
        <div>
          <label className="label">Contact person</label>
          <input className="input" {...register('contactPerson')} />
        </div>
        <div>
          <label className="label">Phone *</label>
          <input className="input" {...register('phoneNumber', { required: 'Required' })} />
          {errors.phoneNumber && <div className="form-error">{errors.phoneNumber.message}</div>}
        </div>
        <div>
          <label className="label">Email</label>
          <input className="input" type="email" {...register('email')} />
        </div>
        <div>
          <label className="label">Category</label>
          <input className="input" placeholder="e.g. Rice, Beverages…" {...register('category')} />
        </div>
        <div>
          <label className="label">GST number</label>
          <input className="input" {...register('gstNumber')} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Address</label>
          <textarea rows={2} className="input" {...register('address')} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Notes</label>
          <textarea rows={2} className="input" {...register('notes')} />
        </div>
      </form>
    </Modal>
  );
}
