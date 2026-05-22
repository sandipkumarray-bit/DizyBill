import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Edit3, Trash2, Plus, ShieldCheck, RefreshCcw,
  Receipt, FileText, Calendar, CheckCircle2, XCircle, AlertCircle, Clock,
  CreditCard, Lock, Download, Share2,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { FullPageSpinner, InlineSpinner } from '../../components/ui/Spinner.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import { billsApi } from '../../api/bills.js';
import { paymentsApi } from '../../api/payments.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatCurrency, formatDate, formatDateTime, toIsoDateInputValue } from '../../utils/format.js';
import {
  PAYMENT_METHOD,
  PAYMENT_METHOD_LABEL,
  PAYMENT_METHOD_OPTIONS,
  PAYMENT_STATUS,
} from '../../constants';

export default function BillDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [bill, setBill] = useState(null);
  const [payments, setPayments] = useState([]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showPayNowModal, setShowPayNowModal] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpData, setOtpData] = useState(null); // { paymentId, otp, expiresAt }
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmPaymentDelete, setConfirmPaymentDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [b, ps] = await Promise.all([
        billsApi.get(id),
        paymentsApi.byBill(id),
      ]);
      setBill(b);
      setPayments(ps || []);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to load bill'));
      navigate('/bills', { replace: true });
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => { load(); }, [load]);

  async function handleDeleteBill() {
    setBusy(true);
    try {
      await billsApi.remove(id);
      toast.success('Bill deleted.');
      navigate('/bills', { replace: true });
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to delete bill'));
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  async function handleDeletePayment(paymentId) {
    setBusy(true);
    try {
      await paymentsApi.remove(paymentId);
      toast.success('Payment deleted.');
      setConfirmPaymentDelete(null);
      await load();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to delete payment'));
    } finally {
      setBusy(false);
    }
  }

  async function handleDownloadPdf() {
    if (!bill) return;
    try {
      const { generateBillPdf } = await import('../../utils/billPdf.js');
      await generateBillPdf(bill);
      toast.success('PDF downloaded.');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to generate PDF'));
    }
  }

  function handleShareWhatsApp() {
    if (!bill) return;
    const balance = Math.max(0, Number(bill.totalAmount || 0) - Number(bill.amountPaid || 0));
    const lines = [
      `*Invoice ${bill.billNumber || ''}*`.trim(),
      `Supplier: ${bill.supplierName || '—'}`,
      `Date: ${formatDate(bill.billDate)}`,
      bill.dueDate ? `Due: ${formatDate(bill.dueDate)}` : null,
      `Total: ${formatCurrency(bill.totalAmount)}`,
      `Paid: ${formatCurrency(bill.amountPaid)}`,
      balance > 0 ? `Balance: ${formatCurrency(balance)}` : '_Fully paid_ ✅',
      '',
      '— sent via DigiBill',
    ].filter(Boolean).join('\n');
    const url = `https://wa.me/?text=${encodeURIComponent(lines)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  async function handleResendOtp(paymentId) {
    try {
      const data = await paymentsApi.resendOtp(paymentId);
      setOtpData({
        paymentId: data.paymentId || paymentId,
        otp: data.otp,
        expiresAt: data.expiresAt,
      });
      setShowOtpModal(true);
      toast.success('New OTP generated.');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to resend OTP'));
    }
  }

  function onPaymentCreated(payment, otpResponse) {
    setShowPaymentModal(false);
    if (otpResponse) {
      setOtpData({
        paymentId: otpResponse.paymentId || payment.id,
        otp: otpResponse.otp,
        expiresAt: otpResponse.expiresAt || payment.otpExpiresAt,
      });
      setShowOtpModal(true);
    } else {
      toast.success('Payment recorded.');
    }
    load();
  }

  if (loading || !bill) return <FullPageSpinner />;

  const balance = Number(bill.totalAmount) - Number(bill.amountPaid);

  return (
    <>
      <PageHeader
        title={`Bill ${bill.billNumber || '—'}`}
        subtitle={
          <span>
            <Link to={`/suppliers/${bill.supplierId}`} className="text-primary-700 hover:underline">
              {bill.supplierName}
            </Link>
            {' · '}
            {formatDate(bill.billDate)}
          </span>
        }
        actions={
          <>
            <Link to="/bills" className="btn-secondary"><ArrowLeft size={16} /> Back</Link>
            <button className="btn-secondary" onClick={handleDownloadPdf}>
              <Download size={16} /> PDF
            </button>
            <button className="btn-secondary" onClick={handleShareWhatsApp}>
              <Share2 size={16} /> WhatsApp
            </button>
            <Link to={`/bills/${id}/edit`} className="btn-secondary"><Edit3 size={16} /> Edit</Link>
            <button className="btn-danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={16} /> Delete
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Summary */}
          <div className="card p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-700">Bill summary</h3>
              <StatusBadge status={bill.paymentStatus} />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <KPI icon={Receipt} label="Total" value={formatCurrency(bill.totalAmount)} />
              <KPI icon={CheckCircle2} label="Paid" value={formatCurrency(bill.amountPaid)} tone="green" />
              <KPI
                icon={AlertCircle}
                label="Balance"
                value={formatCurrency(Math.max(0, balance))}
                tone={balance > 0 ? 'red' : 'gray'}
              />
              <KPI icon={Calendar} label="Due date" value={bill.dueDate ? formatDate(bill.dueDate) : '—'} />
            </div>
            {bill.notes && (
              <div className="mt-4 p-3 bg-slate-50 rounded-lg text-sm text-slate-600">
                <strong className="text-slate-700">Notes: </strong>{bill.notes}
              </div>
            )}
          </div>

          {/* Line items */}
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-700">Line items</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="table-default">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Unit</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">Unit price</th>
                    <th className="text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(bill.items || []).length === 0 ? (
                    <tr><td colSpan={5} className="text-center text-slate-500 py-6">No items</td></tr>
                  ) : bill.items.map((it) => (
                    <tr key={it.id}>
                      <td className="font-medium text-slate-800">{it.productName}</td>
                      <td>{it.unit || '—'}</td>
                      <td className="text-right">{Number(it.quantity)}</td>
                      <td className="text-right">{formatCurrency(it.unitPrice)}</td>
                      <td className="text-right">{formatCurrency(it.totalPrice)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50">
                  <tr><td colSpan={4} className="px-4 py-2 text-right text-slate-600">Subtotal</td>
                    <td className="px-4 py-2 text-right">{formatCurrency(bill.subTotal)}</td></tr>
                  <tr><td colSpan={4} className="px-4 py-2 text-right text-slate-600">Tax</td>
                    <td className="px-4 py-2 text-right">{formatCurrency(bill.taxAmount)}</td></tr>
                  <tr><td colSpan={4} className="px-4 py-2 text-right text-slate-600">Discount</td>
                    <td className="px-4 py-2 text-right">- {formatCurrency(bill.discountAmount)}</td></tr>
                  <tr className="font-semibold text-slate-800"><td colSpan={4} className="px-4 py-2 text-right">Total</td>
                    <td className="px-4 py-2 text-right">{formatCurrency(bill.totalAmount)}</td></tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Payments */}
          <div className="card">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-700">Payments</h3>
              {balance > 0 && !bill.isLocked && (
                <div className="flex flex-wrap gap-2">
                  <button className="btn-secondary" onClick={() => setShowPaymentModal(true)}>
                    <Plus size={16} /> Record payment
                  </button>
                  <button className="btn-primary" onClick={() => setShowPayNowModal(true)}>
                    <CreditCard size={16} /> Pay Now
                  </button>
                </div>
              )}
              {bill.isLocked && (
                <span className="badge-gray inline-flex items-center gap-1">
                  <Lock size={12} /> Locked ledger period
                </span>
              )}
            </div>
            {payments.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No payments recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table-default">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Method</th>
                      <th className="text-right">Amount</th>
                      <th>Reference</th>
                      <th>Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td>{formatDate(p.paymentDate)}</td>
                        <td>{PAYMENT_METHOD_LABEL[p.paymentMethod]}</td>
                        <td className="text-right font-medium">{formatCurrency(p.amount)}</td>
                        <td>{p.referenceNumber || '—'}</td>
                        <td>
                          {p.isVerified ? (
                            <span className="badge-green inline-flex items-center gap-1"><CheckCircle2 size={12} /> Verified</span>
                          ) : p.requiresVerification ? (
                            <span className="badge-blue inline-flex items-center gap-1"><Clock size={12} /> Awaiting OTP</span>
                          ) : (
                            <span className="badge-green inline-flex items-center gap-1"><CheckCircle2 size={12} /> Recorded</span>
                          )}
                        </td>
                        <td className="text-right whitespace-nowrap">
                          {!p.isVerified && p.requiresVerification && (
                            <>
                              <button
                                className="text-primary-700 text-xs font-medium mr-3"
                                onClick={() => {
                                  setOtpData({ paymentId: p.id, otp: '', expiresAt: p.otpExpiresAt });
                                  setShowOtpModal(true);
                                }}
                              >
                                <ShieldCheck size={14} className="inline" /> Verify
                              </button>
                              <button
                                className="text-slate-500 text-xs font-medium mr-3"
                                onClick={() => handleResendOtp(p.id)}
                                title="Generate a new OTP"
                              >
                                <RefreshCcw size={14} className="inline" /> Resend
                              </button>
                            </>
                          )}
                          <button
                            className="text-rose-600 text-xs font-medium"
                            onClick={() => setConfirmPaymentDelete(p)}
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
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {bill.imageUrl && (
            <div className="card p-4">
              <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <FileText size={16} /> Scanned bill
              </h3>
              <a href={resolveImageUrl(bill.imageUrl)} target="_blank" rel="noreferrer">
                <img
                  src={resolveImageUrl(bill.imageUrl)}
                  alt="Bill"
                  className="w-full rounded-lg border border-slate-200 max-h-72 object-contain bg-slate-50"
                />
              </a>
              <p className="text-xs text-slate-500 mt-2">Click image to open full size.</p>
            </div>
          )}

          <div className="card p-4">
            <h3 className="text-sm font-semibold text-slate-700 mb-3">Metadata</h3>
            <dl className="text-sm space-y-2">
              <div className="flex justify-between"><dt className="text-slate-500">Bill number</dt><dd>{bill.billNumber || '—'}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Bill date</dt><dd>{formatDate(bill.billDate)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Due date</dt><dd>{bill.dueDate ? formatDate(bill.dueDate) : '—'}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Created</dt><dd>{formatDateTime(bill.createdAt)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Scanned</dt><dd>{bill.isScanned ? 'Yes' : 'No'}</dd></div>
            </dl>
          </div>
        </div>
      </div>

      {/* Modals */}
      <RecordPaymentModal
        open={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        bill={bill}
        onCreated={onPaymentCreated}
      />

      <PayNowModal
        open={showPayNowModal}
        onClose={() => setShowPayNowModal(false)}
        bill={bill}
        onPaid={() => { setShowPayNowModal(false); load(); }}
      />

      <VerifyOtpModal
        open={showOtpModal}
        onClose={() => { setShowOtpModal(false); setOtpData(null); }}
        seedOtp={otpData?.otp}
        paymentId={otpData?.paymentId}
        expiresAt={otpData?.expiresAt}
        onVerified={() => { setShowOtpModal(false); setOtpData(null); load(); }}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this bill?"
        description="This will permanently remove the bill and all its payments. This action cannot be undone."
        confirmLabel="Delete bill"
        danger
        loading={busy}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={handleDeleteBill}
      />

      <ConfirmDialog
        open={!!confirmPaymentDelete}
        title="Delete this payment?"
        description={
          confirmPaymentDelete
            ? `Remove ${formatCurrency(confirmPaymentDelete.amount)} payment from ${formatDate(confirmPaymentDelete.paymentDate)}?`
            : ''
        }
        confirmLabel="Delete payment"
        danger
        loading={busy}
        onCancel={() => setConfirmPaymentDelete(null)}
        onConfirm={() => handleDeletePayment(confirmPaymentDelete.id)}
      />
    </>
  );
}

/* ─────── Sub-components ─────── */

function KPI({ icon: Icon, label, value, tone = 'default' }) {
  const tones = {
    default: 'text-slate-800',
    green:   'text-emerald-700',
    red:     'text-rose-700',
    gray:    'text-slate-600',
  };
  return (
    <div className="bg-slate-50 rounded-lg p-3">
      <div className="text-xs text-slate-500 flex items-center gap-1"><Icon size={12} /> {label}</div>
      <div className={`text-base font-semibold mt-1 ${tones[tone] || tones.default}`}>{value}</div>
    </div>
  );
}

function RecordPaymentModal({ open, onClose, bill, onCreated }) {
  const due = Math.max(0, Number(bill?.totalAmount || 0) - Number(bill?.amountPaid || 0));
  const [form, setForm] = useState({
    amount: due,
    paymentDate: toIsoDateInputValue(new Date()),
    paymentMethod: PAYMENT_METHOD.CASH,
    referenceNumber: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({
        amount: due,
        paymentDate: toIsoDateInputValue(new Date()),
        paymentMethod: PAYMENT_METHOD.CASH,
        referenceNumber: '',
        notes: '',
      });
    }
  }, [open, due]);

  async function submit(e) {
    e.preventDefault();
    const amt = Number(form.amount);
    if (!(amt > 0)) { toast.error('Amount must be greater than 0.'); return; }
    if (amt > due + 0.001) { toast.error(`Amount exceeds outstanding balance of ${formatCurrency(due)}.`); return; }
    setSaving(true);
    try {
      const res = await paymentsApi.create({
        billId: bill.id,
        amount: amt,
        paymentDate: form.paymentDate,
        paymentMethod: Number(form.paymentMethod),
        referenceNumber: form.referenceNumber.trim() || null,
        notes: form.notes.trim() || null,
      });
      onCreated(res.payment, res.otp);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to record payment'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record a payment"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="btn-primary" onClick={submit} disabled={saving}>
            {saving ? <InlineSpinner /> : null} Record payment
          </button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-3">
        <div className="bg-slate-50 rounded-lg p-3 text-sm flex justify-between">
          <span className="text-slate-600">Outstanding</span>
          <span className="font-semibold">{formatCurrency(due)}</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="label">Amount *</label>
            <input
              type="number" min="0" step="0.01"
              className="input"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="label">Date *</label>
            <input
              type="date" className="input"
              value={form.paymentDate}
              onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="label">Method *</label>
            <select
              className="input"
              value={form.paymentMethod}
              onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
            >
              {PAYMENT_METHOD_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div className="col-span-2">
            <label className="label">Reference (txn id, cheque #…)</label>
            <input
              className="input"
              value={form.referenceNumber}
              onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })}
            />
          </div>
          <div className="col-span-2">
            <label className="label">Notes</label>
            <textarea
              className="input min-h-[60px]"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </div>
        {Number(form.paymentMethod) === PAYMENT_METHOD.CASH && (
          <div className="text-xs text-blue-700 bg-blue-50 border border-blue-100 rounded-lg p-2">
            <ShieldCheck size={12} className="inline mr-1" />
            Cash payments require an OTP shared with the supplier for verification.
          </div>
        )}
      </form>
    </Modal>
  );
}

function VerifyOtpModal({ open, onClose, seedOtp, paymentId, expiresAt, onVerified }) {
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setOtp(seedOtp || '');
  }, [open, seedOtp]);

  async function submit(e) {
    e?.preventDefault?.();
    if (!otp.trim()) { toast.error('Enter the OTP.'); return; }
    setBusy(true);
    try {
      await paymentsApi.verify({ paymentId, otp: otp.trim() });
      toast.success('Payment verified.');
      onVerified();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Verification failed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Verify payment OTP"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={busy}>Close</button>
          <button className="btn-primary" onClick={submit} disabled={busy}>
            {busy ? <InlineSpinner /> : <ShieldCheck size={16} />} Verify
          </button>
        </>
      }
    >
      <form onSubmit={submit}>
        {seedOtp ? (
          <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 text-center mb-4">
            <div className="text-xs text-slate-600">Share this OTP with the supplier:</div>
            <div className="text-3xl tracking-[0.4em] font-bold text-blue-700 my-2">{seedOtp}</div>
            {expiresAt && (
              <div className="text-xs text-slate-500">Expires at {formatDateTime(expiresAt)}</div>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-600 mb-3">Enter the 6-digit OTP the supplier provided to confirm this cash payment.</p>
        )}
        <label className="label">OTP</label>
        <input
          className="input text-center tracking-[0.3em] text-lg"
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          maxLength={6}
          placeholder="000000"
        />
        <p className="text-xs text-slate-500 mt-2">
          <XCircle size={12} className="inline mr-1" />
          The transaction stays pending until verified.
        </p>
      </form>
    </Modal>
  );
}

function PayNowModal({ open, onClose, bill, onPaid }) {
  const due = Math.max(0, Number(bill?.totalAmount || 0) - Number(bill?.amountPaid || 0));
  const [amount, setAmount] = useState(due);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setAmount(due);
      setNotes('');
    }
  }, [open, due]);

  async function submit(e) {
    e?.preventDefault?.();
    const amt = Number(amount);
    if (!(amt > 0)) return toast.error('Amount must be > 0');
    if (amt > due + 0.001) return toast.error(`Amount exceeds outstanding balance of ${formatCurrency(due)}.`);
    setBusy(true);
    try {
      await paymentsApi.payNow({ billId: bill.id, amount: amt, notes: notes.trim() || null });
      toast.success('Paid successfully via simulated gateway.');
      onPaid();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Payment failed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pay Now (simulated gateway)"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn-primary" onClick={submit} disabled={busy}>
            {busy ? <InlineSpinner /> : <CreditCard size={16} />} Pay {formatCurrency(amount || 0)}
          </button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-3">
        <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 text-sm text-blue-800">
          Simulated UPI / gateway payment for demo purposes. In production this would call Razorpay / UPI Intent SDK.
        </div>
        <div className="bg-slate-50 rounded-lg p-3 text-sm flex justify-between">
          <span className="text-slate-600">Outstanding</span>
          <span className="font-semibold">{formatCurrency(due)}</span>
        </div>
        <div>
          <label className="label">Amount *</label>
          <input
            type="number"
            min="0"
            step="0.01"
            className="input"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="label">Notes (optional)</label>
          <textarea
            className="input min-h-[60px]"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}

function resolveImageUrl(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  const host = import.meta.env.VITE_API_HOST?.replace(/\/$/, '') || '';
  return `${host}${url.startsWith('/') ? '' : '/'}${url}`;
}
