import { useState, useEffect } from "react";
import { Search, Eye, ShieldAlert, ShieldCheck, Loader2, X, AlertCircle, CheckCircle2 } from "lucide-react";
import AdminLayout from "../../components/admin/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import { useDebouncedValue } from "../../hooks/useProductQueries";
import * as shopApi from "../../api/shopApi";

export default function AdminCustomersPage() {
  const { token } = useAuth();
  const [customers, setCustomers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 350);
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    loadCustomers();
  }, [debouncedSearch, status, page]);

  const loadCustomers = async () => {
    setLoading(true);
    try {
      const res = await shopApi.getAdminCustomers(
        { page, limit: 20, status, search: debouncedSearch || undefined },
        token
      );
      setCustomers(res?.data?.customers || []);
      setPagination(res?.data?.pagination || { page: 1, totalPages: 1 });
    } catch (err) {
      setError(err.message || "Failed to load customers.");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleSuspend = async (c) => {
    const actionLabel = c.isSuspended ? "reactivate" : "suspend";
    const reason = prompt(`Enter reason to ${actionLabel} "${c.name}":`);
    if (!reason) return;
    setError("");
    setSuccess("");
    try {
      await shopApi.updateAdminCustomerStatus(
        c.id,
        { isSuspended: !c.isSuspended, reason },
        token
      );
      setSuccess(`Customer "${c.name}" ${c.isSuspended ? "reactivated" : "suspended"}.`);
      await loadCustomers();
    } catch (err) {
      setError(err.message || "Failed to update customer status.");
    }
  };

  const openDetail = async (id) => {
    try {
      const res = await shopApi.getAdminCustomerDetail(id, token);
      setDetail(res?.data || null);
    } catch (err) {
      setError(err.message || "Failed to load customer details.");
    }
  };

  return (
    <AdminLayout
      title="Customer Management"
      subtitle="View customer order history, purchase totals, and account status."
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
            placeholder="Search name or email..."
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
          <option value="all">All Accounts</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      <div className="bg-white border border-stone-200 rounded-xs overflow-x-auto">
        {loading ? (
          <div className="py-16 text-center text-stone-400 text-xs flex items-center justify-center gap-2">
            <Loader2 size={16} className="animate-spin" /> Loading customers...
          </div>
        ) : customers.length === 0 ? (
          <div className="py-16 text-center text-stone-400 text-sm">No customers found.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4 text-right">Orders</th>
                <th className="py-3 px-4 text-right">Total Spend</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Joined</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {customers.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 px-4">
                    <span className="font-semibold text-stone-900">{c.name}</span>
                    <span className="block text-[11px] text-stone-400">{c.email}</span>
                  </td>
                  <td className="py-3 px-4 text-right">{c.totalOrders}</td>
                  <td className="py-3 px-4 text-right font-semibold">
                    ₹{c.totalPurchaseValue.toLocaleString()}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-semibold uppercase rounded-xs ${
                        c.isSuspended
                          ? "bg-rose-50 text-rose-700"
                          : "bg-green-50 text-green-700"
                      }`}
                    >
                      {c.isSuspended ? "Suspended" : "Active"}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-stone-500">
                    {new Date(c.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-4 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => openDetail(c.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-stone-300 text-stone-700 hover:bg-stone-50"
                    >
                      <Eye size={12} /> Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleSuspend(c)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 border ${
                        c.isSuspended
                          ? "border-green-300 text-green-700 hover:bg-green-50"
                          : "border-rose-300 text-rose-700 hover:bg-rose-50"
                      }`}
                    >
                      {c.isSuspended ? <ShieldCheck size={12} /> : <ShieldAlert size={12} />}
                      {c.isSuspended ? "Reactivate" : "Suspend"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {detail && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 flex items-center justify-center p-4">
          <div className="bg-white max-w-xl w-full p-6 rounded-xs shadow-xl max-h-[85vh] overflow-y-auto space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="font-display text-xl text-stone-900">{detail.name}</h3>
                <p className="text-stone-500">{detail.email}</p>
              </div>
              <button type="button" onClick={() => setDetail(null)}>
                <X size={18} />
              </button>
            </div>
            {detail.isSuspended && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800">
                Suspended: {detail.suspendedReason}
              </div>
            )}
            <h4 className="font-semibold uppercase tracking-wider text-stone-500">
              Order History ({detail.orders?.length || 0})
            </h4>
            {detail.orders?.length === 0 ? (
              <p className="text-stone-400 py-4">No orders placed.</p>
            ) : (
              <div className="divide-y divide-stone-100 border border-stone-200">
                {detail.orders.map((o) => (
                  <div key={o.id} className="p-2.5 flex justify-between">
                    <span>
                      <strong>#{o.orderNumber}</strong> · {o.status} ({o.paymentStatus})
                    </span>
                    <span className="font-semibold">₹{o.totalAmount.toLocaleString()}</span>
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
