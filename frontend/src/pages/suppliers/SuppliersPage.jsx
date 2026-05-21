import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Search, Users } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { FullPageSpinner } from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { suppliersApi } from '../../api/suppliers.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatCurrency } from '../../utils/format.js';
import SupplierFormModal from './SupplierFormModal.jsx';

export default function SuppliersPage() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const data = await suppliersApi.list();
      setItems(data || []);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to load suppliers'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter((s) =>
      [s.name, s.phoneNumber, s.email, s.category].filter(Boolean).join(' ').toLowerCase().includes(q)
    );
  }, [items, search]);

  function onSaved() {
    setShowForm(false);
    setEditing(null);
    load();
  }

  if (loading) return <FullPageSpinner />;

  return (
    <>
      <PageHeader
        title="Suppliers"
        subtitle="Manage your distributors and view their outstanding dues."
        actions={
          <button className="btn-primary" onClick={() => { setEditing(null); setShowForm(true); }}>
            <Plus size={16} /> Add supplier
          </button>
        }
      />

      <div className="card">
        <div className="p-4 border-b border-slate-200">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              className="input pl-9"
              placeholder="Search by name, phone, category…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No suppliers found"
            description={items.length === 0 ? 'Add your first supplier to get started.' : 'Try a different search.'}
            action={items.length === 0 && (
              <button className="btn-primary" onClick={() => setShowForm(true)}>
                <Plus size={16} /> Add supplier
              </button>
            )}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-default">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Category</th>
                  <th>Total spend</th>
                  <th>Outstanding</th>
                  <th></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link to={`/suppliers/${s.id}`} className="font-medium text-slate-800 hover:text-primary-700">
                        {s.name}
                      </Link>
                      {s.contactPerson && <div className="text-xs text-slate-500">{s.contactPerson}</div>}
                    </td>
                    <td>{s.phoneNumber}</td>
                    <td>{s.category || '—'}</td>
                    <td>{formatCurrency(s.totalSpend)}</td>
                    <td>
                      {s.totalOutstanding > 0 ? (
                        <span className="text-rose-600 font-medium">{formatCurrency(s.totalOutstanding)}</span>
                      ) : (
                        <span className="text-slate-500">{formatCurrency(0)}</span>
                      )}
                    </td>
                    <td className="text-right space-x-2">
                      <button
                        className="text-primary-700 text-xs font-medium"
                        onClick={() => { setEditing(s); setShowForm(true); }}
                      >
                        Edit
                      </button>
                      <Link to={`/suppliers/${s.id}`} className="text-slate-500 text-xs font-medium">View</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <SupplierFormModal
        open={showForm}
        supplier={editing}
        onCancel={() => { setShowForm(false); setEditing(null); }}
        onSaved={onSaved}
      />
    </>
  );
}
