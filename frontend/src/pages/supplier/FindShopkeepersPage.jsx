import { useState } from 'react';
import toast from 'react-hot-toast';
import { Search, Store, Send, CheckCircle2 } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { supplierLinksApi } from '../../api/supplierLinks.js';
import { apiErrorMessage } from '../../api/client.js';

export default function FindShopkeepersPage() {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState({});

  async function search(e) {
    e?.preventDefault?.();
    if (q.trim().length < 2) return toast.error('Type at least 2 characters');
    setLoading(true);
    try {
      const data = await supplierLinksApi.search(q.trim());
      setResults(data || []);
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function sendRequest(shopkeeper) {
    const msg = window.prompt(`Optional message to ${shopkeeper.shopName}:`, '') ?? null;
    try {
      await supplierLinksApi.request({ shopkeeperUserId: shopkeeper.id, message: msg || null });
      setSentTo((s) => ({ ...s, [shopkeeper.id]: true }));
      toast.success('Request sent');
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  }

  return (
    <>
      <PageHeader
        title="Find shopkeepers"
        subtitle="Search by shop name, phone, email or contact name."
      />

      <div className="card p-4 mb-4">
        <form className="flex gap-2" onSubmit={search}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              className="input pl-9"
              placeholder="e.g. Patel Kirana, 9876543210"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Searching…' : 'Search'}
          </button>
        </form>
      </div>

      <div className="card">
        {results.length === 0 ? (
          <EmptyState
            icon={Store}
            title={loading ? 'Searching…' : 'No results yet'}
            description={loading ? '' : 'Try a different search term.'}
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {results.map((s) => (
              <li key={s.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-slate-800">{s.shopName}</div>
                  <div className="text-xs text-slate-500">{s.name} · {s.phoneNumber}</div>
                  {s.shopAddress && <div className="text-xs text-slate-500 mt-0.5">{s.shopAddress}</div>}
                </div>
                {s.alreadyLinked || sentTo[s.id] ? (
                  <span className="badge-green inline-flex items-center gap-1">
                    <CheckCircle2 size={12} /> {s.alreadyLinked ? 'Already linked' : 'Request sent'}
                  </span>
                ) : (
                  <button className="btn-primary" onClick={() => sendRequest(s)}>
                    <Send size={14} /> Send request
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
