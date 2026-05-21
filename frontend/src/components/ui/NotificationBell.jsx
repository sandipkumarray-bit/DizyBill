import { useEffect, useRef, useState } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { notificationsApi } from '../../api/notifications';
import { formatDateTime } from '../../utils/format';
import { NOTIFICATION_TYPE_LABEL } from '../../constants';

const POLL_INTERVAL_MS = 120_000;

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    function onClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  useEffect(() => {
    refreshCount();
    let id = setInterval(refreshCount, POLL_INTERVAL_MS);
    function onVisibility() {
      if (document.visibilityState === 'visible') {
        refreshCount();
        clearInterval(id);
        id = setInterval(refreshCount, POLL_INTERVAL_MS);
      } else {
        clearInterval(id);
      }
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refreshCount() {
    try {
      const res = await notificationsApi.unreadCount();
      setUnread(res?.count ?? 0);
    } catch {
      // ignore
    }
  }

  async function openPanel() {
    setOpen(true);
    setLoading(true);
    try {
      const res = await notificationsApi.list({ page: 1, pageSize: 10 });
      setItems(res?.items || []);
      setUnread(res?.unreadCount ?? 0);
    } finally {
      setLoading(false);
    }
  }

  async function handleClick(n) {
    setOpen(false);
    if (!n.isRead) {
      try {
        await notificationsApi.markRead(n.id);
        setUnread((c) => Math.max(0, c - 1));
      } catch {
        // ignore
      }
    }
    if (n.link) navigate(n.link);
  }

  async function markAll() {
    try {
      await notificationsApi.markAllRead();
      setUnread(0);
      setItems((arr) => arr.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button
        className="p-2 rounded-lg hover:bg-slate-100 relative"
        onClick={() => (open ? setOpen(false) : openPanel())}
        aria-label="Notifications"
      >
        <Bell size={20} className="text-slate-600" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold grid place-items-center">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-96 max-h-[28rem] overflow-hidden bg-white border border-slate-200 rounded-xl shadow-lg z-30">
          <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100">
            <div className="font-semibold text-slate-800">Notifications</div>
            <button
              onClick={markAll}
              className="text-xs text-primary-700 hover:underline flex items-center gap-1"
            >
              <CheckCheck size={14} /> Mark all read
            </button>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <div className="py-6 text-center text-sm text-slate-500">Loading...</div>
            ) : items.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">No notifications yet.</div>
            ) : (
              items.map((n) => (
                <button
                  key={n.id}
                  onClick={() => handleClick(n)}
                  className={`w-full text-left px-4 py-3 border-b border-slate-100 hover:bg-slate-50 ${
                    !n.isRead ? 'bg-blue-50/40' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-medium text-sm text-slate-800 truncate">{n.title}</div>
                    {!n.isRead && <span className="mt-1 w-2 h-2 rounded-full bg-blue-500 flex-shrink-0" />}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5 line-clamp-2">{n.message}</div>
                  <div className="flex items-center justify-between mt-1">
                    <div className="text-[10px] uppercase tracking-wide text-slate-400">
                      {NOTIFICATION_TYPE_LABEL[n.typeName] || n.typeName}
                    </div>
                    <div className="text-[10px] text-slate-400">{formatDateTime(n.createdAt)}</div>
                  </div>
                </button>
              ))
            )}
          </div>
          <Link
            to="/notifications"
            onClick={() => setOpen(false)}
            className="block text-center py-2 text-xs text-primary-700 border-t border-slate-100 hover:bg-slate-50"
          >
            View all
          </Link>
        </div>
      )}
    </div>
  );
}
