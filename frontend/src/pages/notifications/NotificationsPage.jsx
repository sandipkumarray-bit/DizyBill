import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Bell, Check, CheckCheck, Trash2, RefreshCw } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { FullPageSpinner } from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { notificationsApi } from '../../api/notifications.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatDateTime } from '../../utils/format.js';
import { NOTIFICATION_TYPE_LABEL } from '../../constants';

export default function NotificationsPage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ items: [], unreadCount: 0, totalCount: 0 });
  const [unreadOnly, setUnreadOnly] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await notificationsApi.list({ page: 1, pageSize: 100, unreadOnly });
      setData(res || { items: [] });
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to load notifications'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); /* eslint-disable-line */ }, [unreadOnly]);

  async function markRead(id) {
    try {
      await notificationsApi.markRead(id);
      load();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  }

  async function markAll() {
    try {
      await notificationsApi.markAllRead();
      toast.success('All marked as read');
      load();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  }

  async function remove(id) {
    try {
      await notificationsApi.remove(id);
      load();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  }

  async function generate() {
    try {
      const res = await notificationsApi.generateReminders();
      toast.success(`Generated ${res?.created ?? 0} reminder(s).`);
      load();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  }

  if (loading) return <FullPageSpinner />;

  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle={`${data.unreadCount || 0} unread of ${data.totalCount || 0} total`}
        actions={
          <>
            <button className="btn-secondary" onClick={generate}>
              <RefreshCw size={16} /> Refresh reminders
            </button>
            <button className="btn-secondary" onClick={markAll}>
              <CheckCheck size={16} /> Mark all read
            </button>
          </>
        }
      />

      <div className="card">
        <div className="p-4 border-b border-slate-200 flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => setUnreadOnly(e.target.checked)}
            />
            Show unread only
          </label>
        </div>
        {data.items.length === 0 ? (
          <EmptyState icon={Bell} title="Nothing here" description="No notifications yet." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.items.map((n) => (
              <li key={n.id} className={`p-4 flex items-start gap-4 ${!n.isRead ? 'bg-blue-50/40' : ''}`}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <div className="text-[10px] uppercase tracking-wide text-slate-500">
                      {NOTIFICATION_TYPE_LABEL[n.typeName] || n.typeName}
                    </div>
                    {!n.isRead && <span className="w-2 h-2 rounded-full bg-blue-500" />}
                  </div>
                  <div className="font-medium text-slate-800 mt-0.5">{n.title}</div>
                  <div className="text-sm text-slate-600 mt-0.5">{n.message}</div>
                  <div className="text-[11px] text-slate-400 mt-1">{formatDateTime(n.createdAt)}</div>
                  {n.link && (
                    <Link to={n.link} className="text-xs text-primary-700 hover:underline mt-1 inline-block">
                      Open →
                    </Link>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {!n.isRead && (
                    <button
                      className="text-xs text-primary-700 flex items-center gap-1"
                      onClick={() => markRead(n.id)}
                    >
                      <Check size={12} /> Read
                    </button>
                  )}
                  <button
                    className="text-xs text-rose-600 flex items-center gap-1"
                    onClick={() => remove(n.id)}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
