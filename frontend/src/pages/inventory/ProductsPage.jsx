import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Search, Package, AlertTriangle, Download } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { FullPageSpinner } from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { productsApi } from '../../api/products.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatCurrency, formatNumber } from '../../utils/format.js';
import ProductFormModal from './ProductFormModal.jsx';
import StockAdjustModal from './StockAdjustModal.jsx';

export default function ProductsPage() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [showLowOnly, setShowLowOnly] = useState(false);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [adjusting, setAdjusting] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const data = await productsApi.list();
      setItems(data || []);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to load inventory'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    let list = items;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((p) =>
        [p.name, p.sku, p.category].filter(Boolean).join(' ').toLowerCase().includes(q)
      );
    }
    if (showLowOnly) list = list.filter((p) => p.isLowStock);
    return list;
  }, [items, search, showLowOnly]);

  const lowCount = items.filter((p) => p.isLowStock).length;

  async function handleExportCsv() {
    if (!filtered.length) { toast('Nothing to export.', { icon: 'ℹ️' }); return; }
    const { downloadCsv } = await import('../../utils/csv.js');
    downloadCsv(
      filtered,
      [
        { key: 'name',              header: 'Name' },
        { key: 'sku',               header: 'SKU' },
        { key: 'category',          header: 'Category' },
        { key: 'unit',              header: 'Unit' },
        { key: 'stockQuantity',     header: 'Stock' },
        { key: 'reorderLevel',      header: 'Reorder level' },
        { key: 'lastPurchasePrice', header: 'Last purchase price' },
        { key: 'sellingPrice',      header: 'Selling price' },
        { key: 'isLowStock',        header: 'Low stock', format: (v) => v ? 'YES' : '' },
      ],
      `products-${new Date().toISOString().slice(0, 10)}`,
    );
    toast.success(`Exported ${filtered.length} products.`);
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this product?')) return;
    try {
      await productsApi.remove(id);
      toast.success('Product deleted');
      load();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Delete failed'));
    }
  }

  function onSaved() {
    setShowForm(false);
    setEditing(null);
    load();
  }

  function onAdjusted() {
    setAdjusting(null);
    load();
  }

  if (loading) return <FullPageSpinner />;

  return (
    <>
      <PageHeader
        title="Inventory"
        subtitle="Track stock, reorder levels and selling prices."
        actions={
          <>
            <button type="button" className="btn-secondary" onClick={handleExportCsv}>
              <Download size={16} /> Export CSV
            </button>
            <button className="btn-primary" onClick={() => { setEditing(null); setShowForm(true); }}>
              <Plus size={16} /> Add product
            </button>
          </>
        }
      />

      <div className="card">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              className="input pl-9"
              placeholder="Search by name, SKU, category…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={showLowOnly}
              onChange={(e) => setShowLowOnly(e.target.checked)}
            />
            Low stock only
            {lowCount > 0 && (
              <span className="badge-red flex items-center gap-1">
                <AlertTriangle size={12} /> {lowCount}
              </span>
            )}
          </label>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No products"
            description={items.length === 0 ? 'Add your first product to start tracking stock.' : 'No matches.'}
            action={items.length === 0 && (
              <button className="btn-primary" onClick={() => setShowForm(true)}>
                <Plus size={16} /> Add product
              </button>
            )}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-default">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th>Stock</th>
                  <th>Reorder lvl</th>
                  <th>Selling price</th>
                  <th></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="font-medium text-slate-800">{p.name}</div>
                      {p.lastPurchasePrice != null && (
                        <div className="text-xs text-slate-500">
                          Last purchase: {formatCurrency(p.lastPurchasePrice)}
                        </div>
                      )}
                    </td>
                    <td>{p.sku || '—'}</td>
                    <td>{p.category || '—'}</td>
                    <td>
                      <div className={`font-medium ${p.isLowStock ? 'text-rose-600' : 'text-slate-800'}`}>
                        {formatNumber(p.stockQuantity)} {p.unit || ''}
                      </div>
                      {p.isLowStock && (
                        <div className="text-xs text-rose-500 flex items-center gap-1">
                          <AlertTriangle size={12} /> Low
                        </div>
                      )}
                    </td>
                    <td>{formatNumber(p.reorderLevel)} {p.unit || ''}</td>
                    <td>{formatCurrency(p.sellingPrice)}</td>
                    <td className="text-right space-x-2 whitespace-nowrap">
                      <button
                        className="text-primary-700 text-xs font-medium"
                        onClick={() => setAdjusting(p)}
                      >
                        Adjust stock
                      </button>
                      <button
                        className="text-slate-600 text-xs font-medium"
                        onClick={() => { setEditing(p); setShowForm(true); }}
                      >
                        Edit
                      </button>
                      <button
                        className="text-rose-600 text-xs font-medium"
                        onClick={() => handleDelete(p.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ProductFormModal
        open={showForm}
        product={editing}
        onCancel={() => { setShowForm(false); setEditing(null); }}
        onSaved={onSaved}
      />
      <StockAdjustModal
        product={adjusting}
        onCancel={() => setAdjusting(null)}
        onSaved={onAdjusted}
      />
    </>
  );
}
