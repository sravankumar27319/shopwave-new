import { useState, useEffect } from "react";
import { Search, RotateCcw, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import AdminLayout from "../../components/admin/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import { useDebouncedValue } from "../../hooks/useProductQueries";
import * as shopApi from "../../api/shopApi";

export default function AdminPaymentsPage() {
  const { token } = useAuth();
  const [payments, setPayments] = useState([]);
  const [webhooks, setWebhooks] = useState([]);
  const [showWebhooks, setShowWebhooks] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 350);
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    loadPayments();
  }, [debouncedSearch, status, page]);

  const loadPayments = async () => {
    setLoading(true);
    try {
      const res = await shopApi.getAdminPayments(
        { page, limit: 20, status, search: debouncedSearch || undefined },
        token
      );
      setPayments(res?.data?.payments || []);
      setPagination(res?.data?.pagination || { page: 1, totalPages: 1 });
    } catch (err) {
      setError(err.message || "Failed to load payments.");
    } finally {
      setLoading(false);
    }
  };

  const handleRefund = async (p) => {
    const reason = prompt(`Enter refund reason for Order #${p.orderNumber}:`);
    if (!reason) return;
    setBusyId(p.id);
    setError("");
    setSuccess("");
    try {
      await shopApi.refundAdminPayment(p.id, reason, token);
      setSuccess(`Refund processed for Order #${p.orderNumber}.`);
      await loadPayments();
    } catch (err) {
      setError(err.message || "Refund failed.");
    } finally {
      setBusyId(null);
    }
  };

  const loadWebhooks = async () => {
    try {
      const res = await shopApi.getAdminWebhooks(token);
      setWebhooks(res?.data || []);
      setShowWebhooks(true);
    } catch (err) {
      setError(err.message || "Failed to load webhook history.");
    }
  };

  return (
    <AdminLayout
      title="Payment Management"
      subtitle="Inspect Razorpay/gateway transactions, webhook logs, and process provider refunds."
      actions={
        <button
          type="button"
          onClick={loadWebhooks}
          className="border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
        >
          Webhook History
        </button>
      }
    >
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xs flex items-center gap-2">
          <AlertCircle size={15} /> {error}
        </div>
      )}
      {success && (
        <div className="p-3 bg-green-50 border border-green-200 text-green-800 text-xs rounded-xs flex items-center gap-2">
          <CheckCircle2 size={15} /> {success}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Transaction ID, Order #, or email..."
            className="w-full border border-stone-200 pl-9 pr-3 py-2 text-xs bg-white"
          />
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="border border-stone-200 px-3 py-2 text-xs bg-white"
        >
          <option value="all">All Statuses</option>
          {["PENDING", "SUCCESS", "FAILED", "REFUNDED"].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-stone-200 rounded-xs overflow-x-auto">
        {loading ? (
          <div className="py-16 text-center text-stone-400 text-xs flex items-center justify-center gap-2">
            <Loader2 size={16} className="animate-spin" /> Loading payments...
          </div>
        ) : payments.length === 0 ? (
          <div className="py-16 text-center text-stone-400 text-sm">No payments found.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Order #</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Provider / Ref</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 px-4 font-mono font-semibold text-stone-900">
                    #{p.orderNumber}
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-medium text-stone-800">{p.customer?.name}</span>
                    <span className="block text-[11px] text-stone-400">{p.customer?.email}</span>
                  </td>
                  <td className="py-3 px-4 font-mono">
                    <span className="uppercase">{p.provider}</span>
                    {p.method && <span className="ml-1 text-[10px] text-stone-500">({p.method})</span>}
                    {p.providerOrderId && (
                      <span className="block text-[10px] text-stone-500 truncate max-w-[180px]">
                        Order: {p.providerOrderId}
                      </span>
                    )}
                    {p.providerPaymentId && (
                      <span className="block text-[10px] text-stone-400 truncate max-w-[180px]">
                        Pay: {p.providerPaymentId}
                      </span>
                    )}
                    {p.failureReason && (
                      <span className="block text-[10px] text-rose-600 truncate max-w-[180px]">
                        {p.failureReason}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-semibold">
                    ₹{p.amount.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 font-semibold">{p.status}</td>
                  <td className="py-3 px-4 text-stone-500">
                    {new Date(p.createdAt).toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {p.status === "SUCCESS" ? (
                      p.refundSupported ? (
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => handleRefund(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 border border-rose-300 text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                        >
                          <RotateCcw size={12} /> Refund
                        </button>
                      ) : (
                        <span className="text-[11px] text-stone-400">
                          Provider refund unavailable
                        </span>
                      )
                    ) : (
                      <span className="text-[11px] text-stone-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {pagination.totalPages > 1 && (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={!pagination.hasPrevPage}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1.5 border border-stone-200 text-xs disabled:opacity-40"
          >
            Previous
          </button>
          <span className="px-2 py-1.5 text-xs text-stone-500">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={!pagination.hasNextPage}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 border border-stone-200 text-xs disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      {showWebhooks && (
        <div className="bg-white border border-stone-200 p-5 rounded-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg text-stone-900">Recent Webhook Events</h2>
            <button
              type="button"
              onClick={() => setShowWebhooks(false)}
              className="text-xs text-stone-500 hover:text-stone-900"
            >
              Close
            </button>
          </div>
          {webhooks.length === 0 ? (
            <p className="text-xs text-stone-400">No webhook events recorded yet.</p>
          ) : (
            <div className="divide-y divide-stone-100 text-xs">
              {webhooks.map((w) => (
                <div key={w.id} className="py-2 flex justify-between gap-4">
                  <span className="font-mono">
                    <strong>{w.eventType}</strong> ({w.provider}) · {w.eventId}
                  </span>
                  <span className="text-stone-400">
                    {new Date(w.processedAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </AdminLayout>
  );
}
