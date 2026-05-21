import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Receipt } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiErrorMessage } from '../../api/client.js';
import { USER_ROLE_OPTIONS, USER_ROLE } from '../../constants';

export default function RegisterPage() {
  const { register: registerUser, loading } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors }, watch } = useForm({
    defaultValues: { name: '', email: '', phoneNumber: '', shopName: '', password: '', confirmPassword: '', role: 'Shopkeeper' },
  });

  async function onSubmit(values) {
    const { confirmPassword, ...payload } = values;
    try {
      const user = await registerUser(payload);
      toast.success('Account created!');
      const role = user?.role || user?.roleName || payload.role;
      navigate(role === USER_ROLE.SUPPLIER ? '/supplier' : '/dashboard', { replace: true });
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Registration failed'));
    }
  }

  const password = watch('password');

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex bg-gradient-to-br from-primary-600 to-primary-800 text-white p-12 flex-col justify-between">
        <div className="flex items-center gap-2 text-2xl font-semibold">
          <Receipt /> DigiBill
        </div>
        <div>
          <h1 className="text-4xl font-bold leading-tight">Start digitizing today.</h1>
          <p className="mt-4 text-primary-100">Replace your paper register with a digital ledger in minutes.</p>
        </div>
        <div className="text-sm text-primary-100">© {new Date().getFullYear()} DigiBill</div>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2 text-2xl font-semibold text-primary-700 mb-8">
            <Receipt /> DigiBill
          </div>
          <h2 className="text-2xl font-semibold text-slate-800">Create account</h2>
          <p className="text-sm text-slate-500 mt-1">It only takes a minute.</p>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            <div>
              <label className="label">I am a</label>
              <select className="input" {...register('role', { required: true })}>
                {USER_ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              <p className="text-xs text-slate-500 mt-1">
                Shopkeepers track bills & inventory. Suppliers issue digital invoices to linked shopkeepers.
              </p>
            </div>
            <div>
              <label className="label">Your name</label>
              <input className="input" {...register('name', { required: 'Required' })} />
              {errors.name && <div className="form-error">{errors.name.message}</div>}
            </div>
            <div>
              <label className="label">Shop / business name</label>
              <input className="input" {...register('shopName', { required: 'Required' })} />
              {errors.shopName && <div className="form-error">{errors.shopName.message}</div>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label">Email</label>
                <input
                  className="input"
                  type="email"
                  {...register('email', {
                    required: 'Required',
                    pattern: { value: /^\S+@\S+\.\S+$/, message: 'Invalid email' },
                  })}
                />
                {errors.email && <div className="form-error">{errors.email.message}</div>}
              </div>
              <div>
                <label className="label">Phone</label>
                <input
                  className="input"
                  {...register('phoneNumber', {
                    required: 'Required',
                    pattern: { value: /^[0-9+\-\s]{7,15}$/, message: 'Invalid phone' },
                  })}
                />
                {errors.phoneNumber && <div className="form-error">{errors.phoneNumber.message}</div>}
              </div>
            </div>
            <div>
              <label className="label">Password</label>
              <input
                className="input"
                type="password"
                {...register('password', {
                  required: 'Required',
                  minLength: { value: 6, message: 'Min 6 chars' },
                })}
              />
              {errors.password && <div className="form-error">{errors.password.message}</div>}
            </div>
            <div>
              <label className="label">Confirm password</label>
              <input
                className="input"
                type="password"
                {...register('confirmPassword', {
                  required: 'Required',
                  validate: (v) => v === password || 'Passwords do not match',
                })}
              />
              {errors.confirmPassword && <div className="form-error">{errors.confirmPassword.message}</div>}
            </div>

            <button type="submit" className="btn-primary w-full" disabled={loading}>
              {loading ? 'Creating account…' : 'Create account'}
            </button>
          </form>

          <p className="text-sm text-slate-600 mt-6">
            Already registered?{' '}
            <Link to="/login" className="text-primary-700 font-medium hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
