import { useState, useEffect } from "react";
import { Loader2, AlertCircle } from "lucide-react";
import AdminLayout from "../../components/admin/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import * as shopApi from "../../api/shopApi";

export default function AdminAnalyticsPage() {
  const { token } = useAuth();
  const [range, setRange] = useState("30d");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    shopApi
      .getAdminAnalytics(range, token)
      .then((res) => setData(res?.data || null))
      .catch((err) => setError(err.message || "Failed to load analytics."))
      .finally(() => setLoading(false));
  }, [range, token]);

  const summary = data?.summary || {};
  const payments = data?.paymentBreakdown || {};
  const inv = data?.inventorySummary || {};

  return (
    <AdminLayout
      title="Analytics & Reports"
      subtitle="Revenue, category performance, payment outcomes, and inventory health."
      actions={
        <select
          value={range}
          onChange={(e) => setRange(e.target.value)}
          className="border border-stone-300 px-3 py-2 text-xs bg-white font-medium"
        >
          <option value="7d">Last 7 Days</option>
          <option value="30d">Last 30 Days</option>
          <option value="90d">Last 90 Days</option>
          <option value="all">All Time</option>
        </select>
      }
    >
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xs flex items-center gap-2">
          <AlertCircle size={15} /> {error}
        </div>
      )}

      {loading ? (
        <div className="py-20 text-center text-stone-400 text-xs flex items-center justify-center gap-2">
          <Loader2 size={18} className="animate-spin" /> Computing analytics...
        </div>
      ) : (
        <div className="space-y-6">
          {data?.revenueRule && (
            <p className="text-[11px] text-stone-500 bg-stone-50 border border-stone-200 px-3 py-2 rounded-xs">
              <strong>Calculation Rule:</strong> {data.revenueRule}
            </p>
          )}

          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <Stat label="Paid Revenue" value={`₹${Number(summary.totalRevenue || 0).toLocaleString()}`} />
            <Stat label="Paid Orders" value={summary.paidOrderCount ?? 0} />
            <Stat label="Avg Order Value" value={`₹${Number(summary.averageOrderValue || 0).toLocaleString()}`} />
            <Stat label="Cancellation Rate" value={`${summary.cancellationRate ?? 0}%`} />
            <Stat label="Refund Rate" value={`${summary.returnRate ?? 0}%`} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Sales by Category */}
            <div className="bg-white border border-stone-200 p-5 rounded-xs">
              <h2 className="font-display text-lg text-stone-900 mb-4">Sales by Category</h2>
              {(data?.salesByCategory || []).length === 0 ? (
                <p className="text-xs text-stone-400 py-6 text-center">No paid category sales yet.</p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {data.salesByCategory.map((c) => (
                    <div key={c.category} className="flex justify-between pb-2 border-b border-stone-100">
                      <span className="font-semibold text-stone-800">
                        {c.category} ({c.units} units)
                      </span>
                      <span className="font-semibold">₹{c.revenue.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Payment & Inventory Breakdown */}
            <div className="bg-white border border-stone-200 p-5 rounded-xs space-y-5">
              <div>
                <h2 className="font-display text-lg text-stone-900 mb-3">Payment Outcomes</h2>
                <div className="grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="bg-green-50 p-2.5">
                    <span className="block text-[10px] text-green-700 font-semibold">SUCCESS</span>
                    <span className="text-base font-bold text-green-900">{payments.SUCCESS ?? 0}</span>
                  </div>
                  <div className="bg-rose-50 p-2.5">
                    <span className="block text-[10px] text-rose-700 font-semibold">FAILED</span>
                    <span className="text-base font-bold text-rose-900">{payments.FAILED ?? 0}</span>
                  </div>
                  <div className="bg-stone-50 p-2.5">
                    <span className="block text-[10px] text-stone-600 font-semibold">PENDING</span>
                    <span className="text-base font-bold text-stone-900">{payments.PENDING ?? 0}</span>
                  </div>
                  <div className="bg-amber-50 p-2.5">
                    <span className="block text-[10px] text-amber-700 font-semibold">REFUNDED</span>
                    <span className="text-base font-bold text-amber-900">{payments.REFUNDED ?? 0}</span>
                  </div>
                </div>
              </div>

              <div>
                <h2 className="font-display text-lg text-stone-900 mb-3">Inventory Snapshot</h2>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="bg-stone-50 p-2.5">
                    <span className="text-stone-400 block">Total Units</span>
                    <span className="font-bold text-stone-900">{inv.totalUnits ?? 0}</span>
                  </div>
                  <div className="bg-stone-50 p-2.5">
                    <span className="text-stone-400 block">Reserved</span>
                    <span className="font-bold text-amber-700">{inv.reservedUnits ?? 0}</span>
                  </div>
                  <div className="bg-stone-50 p-2.5">
                    <span className="text-stone-400 block">Sold</span>
                    <span className="font-bold text-green-700">{inv.soldUnits ?? 0}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Top Products */}
          <div className="bg-white border border-stone-200 p-5 rounded-xs">
            <h2 className="font-display text-lg text-stone-900 mb-4">Top-Performing Products</h2>
            {(data?.topProducts || []).length === 0 ? (
              <p className="text-xs text-stone-400 py-6 text-center">No product sales in this period.</p>
            ) : (
              <div className="divide-y divide-stone-100 text-xs">
                {data.topProducts.map((p) => (
                  <div key={p.productId} className="py-2.5 flex justify-between">
                    <span className="font-semibold text-stone-800">
                      {p.name} <span className="text-stone-400 font-normal">({p.units} units)</span>
                    </span>
                    <span className="font-semibold">₹{p.revenue.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

function Stat({ label, value }) {
  return (
    <div className="bg-white border border-stone-200 p-4 rounded-xs">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 block mb-1">
        {label}
      </span>
      <span className="font-display text-xl font-semibold text-stone-900">{value}</span>
    </div>
  );
}
