import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  IndianRupee,
  ShoppingCart,
  Users,
  Package,
  Clock,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import AdminLayout from "../../components/admin/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import * as shopApi from "../../api/shopApi";

export default function AdminDashboardPage() {
  const { token } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    shopApi
      .getAdminDashboard(token)
      .then((res) => setData(res?.data || null))
      .catch((err) => setError(err.message || "Failed to load dashboard metrics."))
      .finally(() => setLoading(false));
  }, [token]);

  const kpis = data?.kpis || {};
  const maxTrendRev = Math.max(1, ...(data?.salesTrend || []).map((d) => d.revenue));

  return (
    <AdminLayout
      title="Dashboard Overview"
      subtitle="Live metrics computed from PostgreSQL orders, payments, inventory, and customer records."
    >
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xs">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-20 text-center text-stone-400 text-xs flex items-center justify-center gap-2">
          <Loader2 size={18} className="animate-spin" /> Loading live metrics...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Primary KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <KpiCard
              label="Total Revenue"
              value={`₹${Number(kpis.totalRevenue || 0).toLocaleString()}`}
              icon={IndianRupee}
              tone="emerald"
            />
            <KpiCard
              label="Total Orders"
              value={kpis.totalOrders ?? 0}
              icon={ShoppingCart}
              tone="stone"
            />
            <KpiCard
              label="Total Customers"
              value={kpis.totalCustomers ?? 0}
              icon={Users}
              tone="blue"
            />
            <KpiCard
              label="Total Products"
              value={kpis.totalProducts ?? 0}
              icon={Package}
              tone="amber"
            />
          </div>

          {/* Operational KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <MiniStat label="Pending Orders" value={kpis.pendingOrders ?? 0} icon={Clock} />
            <MiniStat label="Awaiting Fulfillment" value={kpis.awaitingFulfillment ?? 0} icon={Package} />
            <MiniStat label="Cancelled Orders" value={kpis.cancelledOrders ?? 0} icon={XCircle} />
            <MiniStat label="Low-Stock SKUs" value={kpis.lowStockProducts ?? 0} icon={AlertTriangle} />
            <MiniStat label="Out-of-Stock SKUs" value={kpis.outOfStockProducts ?? 0} icon={XCircle} />
            <MiniStat
              label="Payments (OK / Fail)"
              value={`${kpis.successfulPayments ?? 0} / ${kpis.failedPayments ?? 0}`}
              icon={CheckCircle2}
            />
          </div>

          {/* 14-Day Sales Trend + Top Products */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-stone-200 p-5 rounded-xs overflow-x-auto">
              <h2 className="font-display text-lg text-stone-900 mb-4">
                14-Day Paid Sales Trend
              </h2>
              <div className="flex items-end gap-1.5 h-40 pt-4 min-w-[360px]">
                {(data?.salesTrend || []).map((day) => {
                  const pct = Math.max(4, Math.round((day.revenue / maxTrendRev) * 100));
                  return (
                    <div
                      key={day.date}
                      className="flex-1 flex flex-col items-center gap-1 group"
                      title={`${day.date}: ₹${day.revenue.toLocaleString()} (${day.orders} orders)`}
                    >
                      <div className="w-full bg-stone-100 h-28 flex items-end">
                        <div
                          className="w-full bg-amber-600 group-hover:bg-stone-900 transition-colors"
                          style={{ height: `${day.revenue > 0 ? pct : 2}%` }}
                        />
                      </div>
                      <span className="text-[9px] text-stone-400">
                        {day.date.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-stone-200 p-5 rounded-xs">
              <h2 className="font-display text-lg text-stone-900 mb-4">Top-Selling Products</h2>
              {(data?.topSellingProducts || []).length === 0 ? (
                <p className="text-xs text-stone-400 py-8 text-center">No sales recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  {data.topSellingProducts.map((p) => (
                    <div
                      key={p.productName}
                      className="flex items-center justify-between text-xs pb-2 border-b border-stone-100 last:border-0"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="font-semibold text-stone-900 truncate">{p.productName}</p>
                        <p className="text-stone-400">{p.unitsSold} units sold</p>
                      </div>
                      <span className="font-semibold text-stone-900">
                        ₹{p.revenue.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Orders */}
          <div className="bg-white border border-stone-200 rounded-xs overflow-x-auto">
            <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between">
              <h2 className="font-display text-lg text-stone-900">Recent Orders</h2>
              <Link to="/admin/orders" className="text-xs font-semibold text-amber-700 hover:underline">
                Manage All Orders →
              </Link>
            </div>
            {(data?.recentOrders || []).length === 0 ? (
              <p className="text-xs text-stone-400 py-10 text-center">No orders yet.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-50 text-stone-500 uppercase tracking-wider border-b border-stone-100">
                  <tr>
                    <th className="py-2.5 px-4">Order</th>
                    <th className="py-2.5 px-4">Customer</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Payment</th>
                    <th className="py-2.5 px-4 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {data.recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 px-4 font-mono font-semibold text-stone-900">
                        #{o.orderNumber}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="font-medium text-stone-800">{o.customerName}</span>
                        <span className="block text-[11px] text-stone-400">{o.customerEmail}</span>
                      </td>
                      <td className="py-2.5 px-4">{o.status}</td>
                      <td className="py-2.5 px-4">{o.paymentStatus}</td>
                      <td className="py-2.5 px-4 text-right font-semibold">
                        ₹{o.totalAmount.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

function KpiCard({ label, value, icon: Icon }) {
  return (
    <div className="bg-white border border-stone-200 p-4 rounded-xs">
      <div className="flex items-center justify-between text-stone-400 mb-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider">{label}</span>
        <Icon size={16} className="text-amber-600" />
      </div>
      <p className="font-display text-2xl font-semibold text-stone-900">{value}</p>
    </div>
  );
}

function MiniStat({ label, value, icon: Icon }) {
  return (
    <div className="bg-stone-50 border border-stone-200 p-3 rounded-xs">
      <div className="flex items-center gap-1.5 text-stone-500 text-[11px] mb-1">
        <Icon size={13} />
        <span className="truncate">{label}</span>
      </div>
      <p className="text-base font-bold text-stone-900">{value}</p>
    </div>
  );
}
