import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Store, Send, Check, X, RefreshCcw } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { FullPageSpinner } from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { supplierLinksApi } from '../../api/supplierLinks.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatDate } from '../../utils/format.js';
import { SUPPLIER_LINK_STATUS_BADGE, USER_ROLE } from '../../constants';
import { useAuth } from '../../context/AuthContext.jsx';

export default function LinkedShopkeepersPage() {
  const { user } = useAuth();
  const role = user?.role || user?.roleName;
  const isSupplier = role === USER_ROLE.SUPPLIER;

  const [loading, setLoading] = useState(true);
  const [links, setLinks] = useState([]);

  async function load() {
    setLoading(true);
    try {
      const data = await supplierLinksApi.my();
      setLinks(data || []);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to load links'));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  async function respond(id, accept) {
    try {
      await supplierLinksApi.respond(id, { accept });
      toast.success(accept ? 'Link accepted' : 'Link rejected');
      load();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  }

  async function revoke(id) {
    if (!window.confirm('Revoke this link?')) return;
    try {
      await supplierLinksApi.revoke(id);
      toast.success('Revoked');
      load();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  }

  if (loading) return <FullPageSpinner />;

  return (
    <>
      <PageHeader
        title={isSupplier ? 'Linked shopkeepers' : 'Supplier connections'}
        subtitle={isSupplier ? 'Shopkeepers connected to your supplier account.' : 'Suppliers that can issue you digital invoices.'}
        actions={
          isSupplier && (
            <Link to="/supplier/find-shopkeepers" className="btn-primary">
              <Send size={16} /> Send new request
            </Link>
          )
        }
      />

      <div className="card">
        {links.length === 0 ? (
          <EmptyState
            icon={Store}
            title="No connections yet"
            description={isSupplier ? 'Search shopkeepers and send a connection request.' : 'No suppliers have requested a connection yet.'}
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {links.map((l) => (
              <li key={l.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-slate-800">
                    {isSupplier ? l.shopkeeperShopName : l.supplierShopName}
                  </div>
                  <div className="text-xs text-slate-500">
                    {isSupplier ? l.shopkeeperUserName : l.supplierUserName} ·
                    Requested {formatDate(l.createdAt)}
                    {l.respondedAt && ` · Responded ${formatDate(l.respondedAt)}`}
                  </div>
                  {l.message && (
                    <div className="text-xs text-slate-600 mt-1 italic">“{l.message}”</div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className={SUPPLIER_LINK_STATUS_BADGE[l.statusName] || 'badge-gray'}>
                    {l.statusName}
                  </span>
                  {!isSupplier && l.statusName === 'Pending' && (
                    <>
                      <button className="btn-primary" onClick={() => respond(l.id, true)}>
                        <Check size={14} /> Accept
                      </button>
                      <button className="btn-secondary" onClick={() => respond(l.id, false)}>
                        <X size={14} /> Reject
                      </button>
                    </>
                  )}
                  {l.statusName === 'Active' && (
                    <button className="btn-secondary" onClick={() => revoke(l.id)}>
                      <RefreshCcw size={14} /> Revoke
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
