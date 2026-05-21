import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Receipt, Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiErrorMessage } from '../../api/client.js';
import { USER_ROLE } from '../../constants';

export default function LoginPage() {
  const { login, loading } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: { emailOrPhone: '', password: '' },
  });

  async function onSubmit(values) {
    try {
      const user = await login(values);
      toast.success('Welcome back!');
      const role = user?.role || user?.roleName;
      navigate(role === USER_ROLE.SUPPLIER ? '/supplier' : '/dashboard', { replace: true });
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Login failed'));
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex bg-gradient-to-br from-primary-600 to-primary-800 text-white p-12 flex-col justify-between">
        <div className="flex items-center gap-2 text-2xl font-semibold">
          <Receipt /> DigiBill
        </div>
        <div>
          <h1 className="text-4xl font-bold leading-tight">Digitize your supplier ledger.</h1>
          <p className="mt-4 text-primary-100">
            Scan bills, track suppliers, settle dues with OTP — all from one place.
          </p>
        </div>
        <div className="text-sm text-primary-100">© {new Date().getFullYear()} DigiBill</div>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2 text-2xl font-semibold text-primary-700 mb-8">
            <Receipt /> DigiBill
          </div>
          <h2 className="text-2xl font-semibold text-slate-800">Sign in</h2>
          <p className="text-sm text-slate-500 mt-1">Welcome back, shopkeeper.</p>

          <form className="mt-8 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            <div>
              <label className="label">Email or phone</label>
              <input
                className="input"
                placeholder="you@shop.com or 98xxxxxxxx"
                {...register('emailOrPhone', { required: 'Required' })}
              />
              {errors.emailOrPhone && <div className="form-error">{errors.emailOrPhone.message}</div>}
            </div>
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input
                  className="input pr-10"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  {...register('password', { required: 'Required' })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-2 grid place-items-center text-slate-400"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.password && <div className="form-error">{errors.password.message}</div>}
            </div>

            <button type="submit" className="btn-primary w-full" disabled={loading}>
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="text-sm text-slate-600 mt-6">
            New here?{' '}
            <Link to="/register" className="text-primary-700 font-medium hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
