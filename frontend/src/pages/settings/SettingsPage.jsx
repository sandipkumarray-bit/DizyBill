import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { Store, Mail, Phone, MapPin, Hash, LogOut, User } from 'lucide-react';

export default function SettingsPage() {
  const { user, logout } = useAuth();

  if (!user) return null;

  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="Your shop profile and account."
        actions={
          <button className="btn-danger" onClick={logout}>
            <LogOut size={16} /> Log out
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-6 lg:col-span-2">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">Shop profile</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
            <Field icon={Store} label="Shop name" value={user.shopName} />
            <Field icon={User} label="Owner name" value={user.name} />
            <Field icon={Mail} label="Email" value={user.email} />
            <Field icon={Phone} label="Phone number" value={user.phoneNumber} />
            <Field icon={MapPin} label="Shop address" value={user.shopAddress || '—'} />
            <Field icon={Hash} label="GST number" value={user.gstNumber || '—'} />
          </div>
          <p className="mt-6 text-xs text-slate-500">
            Profile edits are coming in a future release. For now, contact support to update these details.
          </p>
        </div>

        <div className="card p-6">
          <h3 className="text-sm font-semibold text-slate-700 mb-2">About DigiBill</h3>
          <p className="text-sm text-slate-600">
            DigiBill digitizes paper supplier invoices, tracks payments and produces actionable analytics for small retailers.
          </p>
          <ul className="text-sm text-slate-600 mt-3 space-y-1 list-disc list-inside">
            <li>Multi-supplier ledger</li>
            <li>OCR-assisted bill capture</li>
            <li>OTP-verified cash payments</li>
            <li>Monthly / supplier / product analytics</li>
          </ul>
          <div className="mt-4 text-xs text-slate-400">v1.0.0</div>
        </div>
      </div>
    </>
  );
}

function Field({ icon: Icon, label, value }) {
  return (
    <div>
      <div className="text-xs text-slate-500 flex items-center gap-1 mb-1"><Icon size={12} /> {label}</div>
      <div className="text-slate-800 font-medium break-words">{value || '—'}</div>
    </div>
  );
}
