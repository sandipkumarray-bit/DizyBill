import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { TrendingUp, TrendingDown, AlertTriangle, ShoppingCart } from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
  CartesianGrid,
} from 'recharts';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { FullPageSpinner } from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { predictionsApi } from '../../api/predictions.js';
import { apiErrorMessage } from '../../api/client.js';
import { formatCurrency, formatNumber } from '../../utils/format.js';

export default function PredictionsPage() {
  const [loading, setLoading] = useState(true);
  const [forecast, setForecast] = useState(null);
  const [reorder, setReorder] = useState([]);
  const [tops, setTops] = useState(null);
  const [anomalies, setAnomalies] = useState([]);
  const [health, setHealth] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const [h, f, r, t, a] = await Promise.all([
        predictionsApi.health().catch(() => null),
        predictionsApi.monthly({ horizon: 3, historyMonths: 12 }),
        predictionsApi.reorder(),
        predictionsApi.topProducts(),
        predictionsApi.anomalies(),
      ]);
      setHealth(h);
      setForecast(f);
      setReorder(r || []);
      setTops(t);
      setAnomalies(a?.anomalies || []);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to load predictions'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  if (loading) return <FullPageSpinner />;

  const forecastSeries = [
    ...(forecast?.history || []),
    ...(forecast?.forecast || []),
  ];

  return (
    <>
      <PageHeader
        title="Predictions"
        subtitle="ML-powered forecasts, reorder suggestions, trends and anomaly detection."
        actions={
          health && (
            <span className={`badge ${health.mlServiceAvailable ? 'badge-green' : 'badge-yellow'}`}>
              ML service: {health.mlServiceAvailable ? 'live' : 'offline (fallbacks)'}
            </span>
          )
        }
      />

      {/* Forecast */}
      <div className="card p-4 mb-6">
        <div className="font-medium text-slate-800 mb-3">Monthly expenditure forecast (next 3 months)</div>
        {forecastSeries.length === 0 ? (
          <EmptyState title="Not enough data" description="Add some bills to start seeing forecasts." />
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={forecastSeries}>
                <defs>
                  <linearGradient id="forecastFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0ea5e9" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#0ea5e9" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip
                  formatter={(v) => formatCurrency(v)}
                  labelStyle={{ color: '#1e293b', fontWeight: 600 }}
                />
                <Area
                  type="monotone"
                  dataKey="upperBound"
                  stroke="none"
                  fill="url(#forecastFill)"
                />
                <Area
                  type="monotone"
                  dataKey="lowerBound"
                  stroke="none"
                  fill="white"
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="#0284c7"
                  strokeWidth={2}
                  fill="none"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
        <div className="text-xs text-slate-500 mt-2">
          Shaded band = uncertainty (80% confidence interval).
        </div>
      </div>

      {/* Reorder + Anomalies */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="card p-4">
          <div className="font-medium text-slate-800 mb-3 flex items-center gap-2">
            <ShoppingCart size={16} /> Reorder suggestions
          </div>
          {reorder.length === 0 ? (
            <EmptyState title="No reorders needed" description="Stock levels look healthy." />
          ) : (
            <div className="overflow-x-auto">
              <table className="table-default">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Stock</th>
                    <th>Avg/day</th>
                    <th>Days left</th>
                    <th>Order qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reorder.map((r) => (
                    <tr key={r.productId}>
                      <td className="font-medium">{r.productName}</td>
                      <td>{formatNumber(r.currentStock)}</td>
                      <td>{formatNumber(r.avgDailySales)}</td>
                      <td className={r.daysUntilStockout != null && r.daysUntilStockout < 7 ? 'text-rose-600 font-medium' : ''}>
                        {r.daysUntilStockout != null ? r.daysUntilStockout : '—'}
                      </td>
                      <td className="font-medium">{formatNumber(r.recommendedOrderQty)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card p-4">
          <div className="font-medium text-slate-800 mb-3 flex items-center gap-2">
            <AlertTriangle size={16} /> Anomaly months
          </div>
          {anomalies.length === 0 ? (
            <EmptyState title="No anomalies detected" description="Monthly spend has been consistent." />
          ) : (
            <ul className="space-y-2">
              {anomalies.map((a) => (
                <li key={`${a.year}-${a.month}`} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div>
                    <div className="font-medium text-slate-800">{a.label}</div>
                    <div className="text-xs text-slate-500">Score: {a.score} ({a.direction})</div>
                  </div>
                  <div className={`font-semibold ${a.direction === 'high' ? 'text-rose-600' : 'text-emerald-600'}`}>
                    {formatCurrency(a.total)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Top growing / declining */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-4">
          <div className="font-medium text-slate-800 mb-3 flex items-center gap-2 text-emerald-700">
            <TrendingUp size={16} /> Top growing products
          </div>
          {(!tops?.topGrowing || tops.topGrowing.length === 0) ? (
            <EmptyState title="No growth data yet" description="Add more bills over time." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={tops.topGrowing}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="productName" fontSize={11} interval={0} angle={-15} textAnchor="end" height={50} />
                  <YAxis fontSize={11} />
                  <Tooltip formatter={(v) => formatCurrency(v)} />
                  <Legend />
                  <Bar dataKey="totalSpend" name="Total spend" fill="#10b981" />
                  <Bar dataKey="recentSpend" name="Recent" fill="#0ea5e9" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card p-4">
          <div className="font-medium text-slate-800 mb-3 flex items-center gap-2 text-rose-700">
            <TrendingDown size={16} /> Top declining products
          </div>
          {(!tops?.topDeclining || tops.topDeclining.length === 0) ? (
            <EmptyState title="No decline data" description="Add more bills over time." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={tops.topDeclining}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="productName" fontSize={11} interval={0} angle={-15} textAnchor="end" height={50} />
                  <YAxis fontSize={11} />
                  <Tooltip formatter={(v) => formatCurrency(v)} />
                  <Legend />
                  <Bar dataKey="totalSpend" name="Total spend" fill="#f43f5e" />
                  <Bar dataKey="recentSpend" name="Recent" fill="#94a3b8" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
