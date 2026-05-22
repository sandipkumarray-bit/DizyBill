import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Users,
  Settings,
  X,
  Receipt,
  Package,
  ShoppingCart,
  TrendingUp,
  Lock,
  Send,
  Link2,
  Store,
  FileBarChart,
} from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { USER_ROLE } from '../../constants';

const SHOPKEEPER_NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/bills', label: 'Bills', icon: FileText },
  { to: '/suppliers', label: 'Suppliers', icon: Users },
  { to: '/inventory', label: 'Inventory', icon: Package },
  { to: '/sales', label: 'Sales', icon: ShoppingCart },
  { to: '/predictions', label: 'Predictions', icon: TrendingUp },
  { to: '/reports/gst', label: 'GST Report', icon: FileBarChart },
  { to: '/locks', label: 'Ledger Locks', icon: Lock },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const SUPPLIER_NAV = [
  { to: '/supplier', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/supplier/invoices', label: 'Sent Invoices', icon: FileText },
  { to: '/supplier/send-invoice', label: 'New Invoice', icon: Send },
  { to: '/supplier/shopkeepers', label: 'Shopkeepers', icon: Store },
  { to: '/supplier/find-shopkeepers', label: 'Find Shopkeepers', icon: Link2 },
  { to: '/supplier/locks', label: 'Ledger Locks', icon: Lock },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({ open, onClose }) {
  const { user } = useAuth();
  const role = user?.role || user?.roleName || USER_ROLE.SHOPKEEPER;
  const nav = role === USER_ROLE.SUPPLIER ? SUPPLIER_NAV : SHOPKEEPER_NAV;

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 transform transition-transform duration-200 ease-out',
          'lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="h-16 flex items-center justify-between px-5 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-primary-600 text-white grid place-items-center">
              <Receipt size={20} />
            </div>
            <div>
              <div className="font-semibold text-slate-800 text-lg leading-tight">DigiBill</div>
              <div className="text-[10px] text-slate-500 uppercase tracking-wide">
                {role === USER_ROLE.SUPPLIER ? 'Supplier portal' : 'Shopkeeper portal'}
              </div>
            </div>
          </div>
          <button
            className="lg:hidden p-1 rounded hover:bg-slate-100"
            onClick={onClose}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>
        <nav className="p-3 space-y-1">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/supplier'}
              onClick={onClose}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium',
                  isActive
                    ? 'bg-primary-50 text-primary-700'
                    : 'text-slate-700 hover:bg-slate-100'
                )
              }
            >
              <item.icon size={18} />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}
