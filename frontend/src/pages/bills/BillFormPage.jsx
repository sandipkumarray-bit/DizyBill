import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Plus, Trash2, Save, ScanLine, Upload, X } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { FullPageSpinner, InlineSpinner } from '../../components/ui/Spinner.jsx';
import { billsApi } from '../../api/bills.js';
import { suppliersApi } from '../../api/suppliers.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatCurrency, toIsoDateInputValue } from '../../utils/format.js';

const emptyItem = () => ({ productName: '', unit: '', quantity: 1, unitPrice: 0 });

export default function BillFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [suppliers, setSuppliers] = useState([]);

  const [form, setForm] = useState({
    supplierId: '',
    billNumber: '',
    billDate: toIsoDateInputValue(new Date()),
    dueDate: '',
    taxAmount: 0,
    discountAmount: 0,
    notes: '',
    imageUrl: '',
    isScanned: false,
    items: [emptyItem()],
  });

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [supList, bill] = await Promise.all([
          suppliersApi.list(),
          isEdit ? billsApi.get(id) : Promise.resolve(null),
        ]);
        if (!alive) return;
        setSuppliers(supList || []);
        if (bill) {
          setForm({
            supplierId: bill.supplierId,
            billNumber: bill.billNumber || '',
            billDate: toIsoDateInputValue(bill.billDate),
            dueDate: toIsoDateInputValue(bill.dueDate),
            taxAmount: Number(bill.taxAmount || 0),
            discountAmount: Number(bill.discountAmount || 0),
            notes: bill.notes || '',
            imageUrl: bill.imageUrl || '',
            isScanned: !!bill.isScanned,
            items: (bill.items || []).length
              ? bill.items.map((i) => ({
                  productName: i.productName,
                  unit: i.unit || '',
                  quantity: Number(i.quantity),
                  unitPrice: Number(i.unitPrice),
                }))
              : [emptyItem()],
          });
        }
      } catch (err) {
        toast.error(apiErrorMessage(err, 'Failed to load bill'));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [id, isEdit]);

  const subTotal = useMemo(
    () => form.items.reduce((sum, i) => sum + Number(i.quantity || 0) * Number(i.unitPrice || 0), 0),
    [form.items]
  );
  const totalAmount = useMemo(
    () => Math.max(0, subTotal + Number(form.taxAmount || 0) - Number(form.discountAmount || 0)),
    [subTotal, form.taxAmount, form.discountAmount]
  );

  function updateForm(patch) {
    setForm((prev) => ({ ...prev, ...patch }));
  }
  function updateItem(idx, patch) {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
    }));
  }
  function addItem() {
    setForm((prev) => ({ ...prev, items: [...prev.items, emptyItem()] }));
  }
  function removeItem(idx) {
    setForm((prev) => ({
      ...prev,
      items: prev.items.length === 1 ? [emptyItem()] : prev.items.filter((_, i) => i !== idx),
    }));
  }

  function validate() {
    if (!form.supplierId) return 'Please select a supplier.';
    if (!form.billDate) return 'Please pick a bill date.';
    const hasAtLeastOne = form.items.some((i) => i.productName.trim() && Number(i.quantity) > 0 && Number(i.unitPrice) >= 0);
    if (!hasAtLeastOne) return 'Please add at least one valid line item.';
    return null;
  }

  async function handleImage(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setOcrBusy(true);
    try {
      // 1) Upload to server (for the image-attached-to-bill feature)
      const { url } = await billsApi.uploadImage(file);
      updateForm({ imageUrl: url, isScanned: true });

      // 2) Decide engine: server-side Vision LLM (handwriting-capable) if available,
      //    otherwise local Tesseract with preprocessing.
      let parsed = null;
      let engineLabel = 'tesseract';
      try {
        const { ocrApi } = await import('../../api/ocr.js');
        const caps = await ocrApi.capabilities().catch(() => null);

        if (caps?.visionAvailable) {
          toast.success('Reading bill with vision AI…');
          const result = await ocrApi.extract(file);
          engineLabel = result?.engine || 'vision';
          parsed = {
            supplierName: result?.supplierName || null,
            billNumber:   result?.billNumber   || null,
            billDate:     result?.billDate     || null,
            dueDate:      result?.dueDate      || null,
            gstNumber:    result?.gstNumber    || null,
            total:        result?.totalAmount  ?? null,
            tax:          result?.taxAmount    ?? null,
            discount:     result?.discountAmount ?? null,
            items:        result?.items        || [],
          };
        }
      } catch {
        // fall through to local Tesseract
        parsed = null;
      }

      if (!parsed) {
        toast.success('Image uploaded. Running local OCR…');
        const { preprocessForOcr } = await import('../../utils/imagePreprocess.js');
        const processedBlob = await preprocessForOcr(file).catch(() => file);
        const { default: Tesseract } = await import('tesseract.js');
        const objectUrl = URL.createObjectURL(processedBlob);
        const { data } = await Tesseract.recognize(objectUrl, 'eng');
        URL.revokeObjectURL(objectUrl);
        const { parseBillText } = await import('../../utils/ocrParse.js');
        parsed = parseBillText(data?.text || '');
      }

      // 3) Map parsed fields onto the form (only fill blanks unless engine is vision)
      applyParsedToForm(parsed, engineLabel === 'claude-vision' || engineLabel === 'vision');

      const lineCount = parsed.items?.length || 0;
      if (parsed.total || lineCount) {
        toast.success(
          `OCR done (${engineLabel})${lineCount ? ` — ${lineCount} item${lineCount > 1 ? 's' : ''} detected` : ''}. Please verify.`,
        );
      } else {
        toast('OCR finished but no fields detected — please fill manually.', { icon: 'ℹ️' });
      }
    } catch (err) {
      toast.error(apiErrorMessage(err, 'OCR/upload failed'));
    } finally {
      setOcrBusy(false);
    }
  }

  function applyParsedToForm(parsed, isVision) {
    setForm((prev) => {
      const next = { ...prev };

      // Match supplier by case-insensitive name contains
      if (parsed.supplierName && !prev.supplierId) {
        const term = parsed.supplierName.toLowerCase();
        const match = suppliers.find((s) =>
          s.name.toLowerCase() === term || s.name.toLowerCase().includes(term) || term.includes(s.name.toLowerCase()),
        );
        if (match) next.supplierId = match.id;
      }

      if (parsed.billNumber && (!prev.billNumber || isVision)) next.billNumber = parsed.billNumber;
      if (parsed.billDate   && (!prev.billDate   || isVision)) next.billDate   = parsed.billDate;
      if (parsed.dueDate    && (!prev.dueDate    || isVision)) next.dueDate    = parsed.dueDate;
      if (parsed.tax        != null) next.taxAmount      = parsed.tax;
      if (parsed.discount   != null) next.discountAmount = parsed.discount;

      // Items: prefer real line items if we got them; otherwise fall back to single
      // "Scanned items" row populated with the grand total.
      if (parsed.items && parsed.items.length) {
        next.items = parsed.items.map((it) => ({
          productName: it.productName,
          unit: it.unit || '',
          quantity: Number(it.quantity) || 1,
          unitPrice: Number(it.unitPrice) || 0,
        }));
      } else if (parsed.total) {
        next.items = [{ productName: 'Scanned items (edit)', unit: '', quantity: 1, unitPrice: Number(parsed.total) }];
      }
      return next;
    });
  }

  function removeImage() {
    updateForm({ imageUrl: '', isScanned: false });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const err = validate();
    if (err) { toast.error(err); return; }
    setSaving(true);
    try {
      const payload = {
        supplierId: form.supplierId,
        billNumber: form.billNumber.trim(),
        billDate: form.billDate,
        dueDate: form.dueDate || null,
        taxAmount: Number(form.taxAmount || 0),
        discountAmount: Number(form.discountAmount || 0),
        notes: form.notes.trim() || null,
        imageUrl: form.imageUrl || null,
        isScanned: form.isScanned,
        items: form.items
          .filter((i) => i.productName.trim() && Number(i.quantity) > 0)
          .map((i) => ({
            productName: i.productName.trim(),
            unit: i.unit?.trim() || null,
            quantity: Number(i.quantity),
            unitPrice: Number(i.unitPrice),
          })),
      };
      const saved = isEdit
        ? await billsApi.update(id, payload)
        : await billsApi.create(payload);
      toast.success(isEdit ? 'Bill updated.' : 'Bill created.');
      navigate(`/bills/${saved.id}`);
    } catch (e2) {
      toast.error(apiErrorMessage(e2, 'Failed to save bill'));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <FullPageSpinner />;

  return (
    <>
      <PageHeader
        title={isEdit ? 'Edit bill' : 'New bill'}
        subtitle={isEdit ? 'Update bill details and line items.' : 'Record a new supplier invoice — manually or via scan.'}
        actions={
          <Link to="/bills" className="btn-secondary">
            <ArrowLeft size={16} /> Back to bills
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Basic */}
          <div className="card p-4">
            <h3 className="text-sm font-semibold text-slate-700 mb-3">Bill details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label">Supplier *</label>
                <select
                  className="input"
                  value={form.supplierId}
                  onChange={(e) => updateForm({ supplierId: e.target.value })}
                  required
                >
                  <option value="">Select supplier</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                {suppliers.length === 0 && (
                  <div className="form-error">
                    No suppliers yet. <Link to="/suppliers" className="underline">Add one first.</Link>
                  </div>
                )}
              </div>
              <div>
                <label className="label">Bill number</label>
                <input
                  className="input"
                  placeholder="e.g. INV-2024-001"
                  value={form.billNumber}
                  onChange={(e) => updateForm({ billNumber: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Bill date *</label>
                <input
                  type="date"
                  className="input"
                  value={form.billDate}
                  onChange={(e) => updateForm({ billDate: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="label">Due date</label>
                <input
                  type="date"
                  className="input"
                  value={form.dueDate}
                  onChange={(e) => updateForm({ dueDate: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Line items */}
          <div className="card p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-700">Line items</h3>
              <button type="button" className="btn-secondary" onClick={addItem}>
                <Plus size={16} /> Add row
              </button>
            </div>

            <div className="overflow-x-auto -mx-4">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50">
                  <tr className="text-xs font-semibold text-slate-500 uppercase">
                    <th className="px-4 py-2 text-left">Product</th>
                    <th className="px-2 py-2 text-left">Unit</th>
                    <th className="px-2 py-2 text-right">Qty</th>
                    <th className="px-2 py-2 text-right">Unit price</th>
                    <th className="px-2 py-2 text-right">Total</th>
                    <th className="px-2 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {form.items.map((it, idx) => {
                    const lineTotal = Number(it.quantity || 0) * Number(it.unitPrice || 0);
                    return (
                      <tr key={idx} className="border-t border-slate-100">
                        <td className="px-4 py-2">
                          <input
                            className="input"
                            placeholder="Product name"
                            value={it.productName}
                            onChange={(e) => updateItem(idx, { productName: e.target.value })}
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            className="input"
                            placeholder="kg / pcs"
                            value={it.unit}
                            onChange={(e) => updateItem(idx, { unit: e.target.value })}
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number" min="0" step="0.01"
                            className="input text-right"
                            value={it.quantity}
                            onChange={(e) => updateItem(idx, { quantity: e.target.value })}
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number" min="0" step="0.01"
                            className="input text-right"
                            value={it.unitPrice}
                            onChange={(e) => updateItem(idx, { unitPrice: e.target.value })}
                          />
                        </td>
                        <td className="px-2 py-2 text-right whitespace-nowrap">
                          {formatCurrency(lineTotal)}
                        </td>
                        <td className="px-2 py-2 text-right">
                          <button
                            type="button"
                            className="text-rose-600 hover:text-rose-700"
                            onClick={() => removeItem(idx)}
                            title="Remove row"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Notes */}
          <div className="card p-4">
            <label className="label">Notes</label>
            <textarea
              className="input min-h-[80px]"
              placeholder="Optional notes / remarks"
              value={form.notes}
              onChange={(e) => updateForm({ notes: e.target.value })}
            />
          </div>
        </div>

        {/* Sidebar: totals + scan */}
        <div className="space-y-6">
          <div className="card p-4">
            <h3 className="text-sm font-semibold text-slate-700 mb-3">Summary</h3>
            <div className="space-y-2 text-sm">
              <Row label="Subtotal" value={formatCurrency(subTotal)} />
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Tax</span>
                <input
                  type="number" min="0" step="0.01"
                  className="input w-32 text-right"
                  value={form.taxAmount}
                  onChange={(e) => updateForm({ taxAmount: e.target.value })}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Discount</span>
                <input
                  type="number" min="0" step="0.01"
                  className="input w-32 text-right"
                  value={form.discountAmount}
                  onChange={(e) => updateForm({ discountAmount: e.target.value })}
                />
              </div>
              <div className="border-t border-slate-200 my-2"></div>
              <Row label="Total" value={formatCurrency(totalAmount)} bold />
            </div>
          </div>

          <div className="card p-4">
            <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <ScanLine size={16} /> Scan / Upload bill
            </h3>
            <p className="text-xs text-slate-500 mb-3">
              Upload an image of the bill — OCR will try to detect the total and date.
            </p>
            {form.imageUrl ? (
              <div className="relative">
                <img
                  src={resolveImageUrl(form.imageUrl)}
                  alt="Uploaded bill"
                  className="w-full rounded-lg border border-slate-200 max-h-72 object-contain bg-slate-50"
                />
                <button
                  type="button"
                  className="absolute top-2 right-2 bg-white/90 hover:bg-white rounded-full p-1.5 shadow"
                  onClick={removeImage}
                  title="Remove image"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <label className={`flex flex-col items-center justify-center gap-2 p-6 border-2 border-dashed rounded-lg text-sm cursor-pointer ${ocrBusy ? 'opacity-60 pointer-events-none' : 'hover:bg-slate-50'} border-slate-300`}>
                {ocrBusy ? (
                  <>
                    <InlineSpinner size={22} />
                    <span className="text-slate-500">Processing…</span>
                  </>
                ) : (
                  <>
                    <Upload size={22} className="text-slate-400" />
                    <span className="text-slate-600">Click to upload bill image</span>
                    <span className="text-xs text-slate-400">JPG, PNG, WEBP or PDF (max 10 MB)</span>
                  </>
                )}
                <input
                  type="file"
                  className="hidden"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleImage}
                  disabled={ocrBusy}
                />
              </label>
            )}
          </div>

          <div className="card p-4 flex flex-col gap-2">
            <button type="submit" className="btn-primary justify-center" disabled={saving}>
              {saving ? <InlineSpinner /> : <Save size={16} />} {isEdit ? 'Save changes' : 'Create bill'}
            </button>
            <Link to="/bills" className="btn-secondary justify-center">Cancel</Link>
          </div>
        </div>
      </form>
    </>
  );
}

function Row({ label, value, bold }) {
  return (
    <div className={`flex items-center justify-between ${bold ? 'font-semibold text-slate-800 text-base' : 'text-slate-600'}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

function resolveImageUrl(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  const host = import.meta.env.VITE_API_HOST?.replace(/\/$/, '') || '';
  return `${host}${url.startsWith('/') ? '' : '/'}${url}`;
}

// Heuristic extraction of total amount and date from OCR text.
function extractTotalAndDate(text) {
  const result = { total: null, date: null };
  if (!text) return result;

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  // total
  const moneyRegex = /(?:₹|rs\.?|inr|\$)?\s*([0-9][0-9,]*\.?\d{0,2})/i;
  const totalKeywords = /\b(grand\s*total|net\s*total|total\s*amount|amount\s*payable|total)\b/i;
  let best = 0;
  for (const line of lines) {
    if (totalKeywords.test(line)) {
      const matches = [...line.matchAll(/[0-9][0-9,]*\.?\d{0,2}/g)].map((m) => Number(m[0].replace(/,/g, '')));
      const candidate = matches.filter((n) => !isNaN(n) && n > 0).pop();
      if (candidate && candidate > best) best = candidate;
    }
  }
  if (!best) {
    // fallback: largest amount in document
    const all = [...text.matchAll(/[0-9][0-9,]+\.\d{1,2}/g)].map((m) => Number(m[0].replace(/,/g, '')));
    if (all.length) best = Math.max(...all);
  }
  if (best > 0) result.total = best;

  // date dd/mm/yyyy or dd-mm-yyyy or yyyy-mm-dd
  const dateRegex = /\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})\b|\b(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})\b/;
  const m = text.match(dateRegex);
  if (m) {
    try {
      let y, mm, d;
      if (m[4]) { y = m[4]; mm = m[5]; d = m[6]; }
      else { d = m[1]; mm = m[2]; y = m[3]; }
      if (y.length === 2) y = '20' + y;
      const iso = `${y.padStart(4, '0')}-${String(mm).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      // sanity
      const dt = new Date(iso);
      if (!isNaN(dt.getTime())) result.date = iso;
    } catch { /* ignore */ }
  }

  return result;
}
