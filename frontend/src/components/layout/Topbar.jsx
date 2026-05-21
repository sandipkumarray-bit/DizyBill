import { Menu, LogOut, ChevronDown } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useNavigate } from 'react-router-dom';
import NotificationBell from '../ui/NotificationBell.jsx';
import { USER_ROLE } from '../../constants';

export default function Topbar({ onMenuClick }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    function handler(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const role = user?.role || user?.roleName || USER_ROLE.SHOPKEEPER;
  const roleLabel = role === USER_ROLE.SUPPLIER ? 'Supplier' : 'Shopkeeper';

  return (
    <header className="h-16 sticky top-0 z-20 bg-white border-b border-slate-200 flex items-center px-4 sm:px-6">
      <button
        className="lg:hidden p-2 -ml-2 rounded hover:bg-slate-100"
        onClick={onMenuClick}
        aria-label="Open menu"
      >
        <Menu size={22} />
      </button>
      <div className="ml-3 lg:ml-0">
        <div className="text-sm text-slate-500">Welcome back · {roleLabel}</div>
        <div className="text-sm font-medium text-slate-800">
          {user?.shopName || user?.name || 'User'}
        </div>
      </div>

      <div className="ml-auto flex items-center gap-1">
        <NotificationBell />
        <div className="relative" ref={menuRef}>
          <button
            className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100"
            onClick={() => setOpen((v) => !v)}
          >
            <div className="w-8 h-8 grid place-items-center rounded-full bg-primary-100 text-primary-700 font-semibold text-sm">
              {initials}
            </div>
            <ChevronDown size={16} className="text-slate-500" />
          </button>
          {open && (
            <div className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden">
              <div className="px-3 py-2 border-b border-slate-100">
                <div className="text-sm font-medium text-slate-800 truncate">{user?.name}</div>
                <div className="text-xs text-slate-500 truncate">{user?.email}</div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400 mt-1">
                  {roleLabel}
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 w-full px-3 py-2 text-sm text-red-600 hover:bg-red-50"
              >
                <LogOut size={16} /> Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
