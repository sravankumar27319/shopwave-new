import { useState, useEffect } from "react";
import { Loader2, AlertCircle } from "lucide-react";
import AdminLayout from "../../components/admin/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import * as shopApi from "../../api/shopApi";

export default function AdminLogsPage() {
  const { token } = useAuth();
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [entityType, setEntityType] = useState("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    shopApi
      .getAdminActivityLogs({ page, limit: 25, entityType }, token)
      .then((res) => {
        setLogs(res?.data?.logs || []);
        setPagination(res?.data?.pagination || { page: 1, totalPages: 1 });
      })
      .catch((err) => setError(err.message || "Failed to load activity logs."))
      .finally(() => setLoading(false));
  }, [entityType, page, token]);

  return (
    <AdminLayout
      title="Admin Activity Logs"
      subtitle="Audit trail of admin actions across products, orders, payments, customers, and content."
      actions={
        <select
          value={entityType}
          onChange={(e) => {
            setEntityType(e.target.value);
            setPage(1);
          }}
          className="border border-stone-300 px-3 py-2 text-xs bg-white"
        >
          <option value="all">All Entities</option>
          <option value="PRODUCT">Products</option>
          <option value="CATEGORY">Categories</option>
          <option value="ORDER">Orders</option>
          <option value="PAYMENT">Payments</option>
          <option value="CUSTOMER">Customers</option>
          <option value="HOMEPAGE">Homepage</option>
        </select>
      }
    >
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xs flex items-center gap-2">
          <AlertCircle size={15} /> {error}
        </div>
      )}

      <div className="bg-white border border-stone-200 rounded-xs overflow-x-auto">
        {loading ? (
          <div className="py-16 text-center text-stone-400 text-xs flex items-center justify-center gap-2">
            <Loader2 size={16} className="animate-spin" /> Loading audit logs...
          </div>
        ) : logs.length === 0 ? (
          <div className="py-16 text-center text-stone-400 text-sm">No admin activity recorded yet.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Admin</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Entity</th>
                <th className="py-3 px-4">Reason / Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-3 px-4 text-stone-500 whitespace-nowrap">
                    {new Date(l.createdAt).toLocaleString()}
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-semibold text-stone-800">{l.admin?.name}</span>
                    <span className="block text-[11px] text-stone-400">{l.admin?.email}</span>
                  </td>
                  <td className="py-3 px-4 font-mono font-semibold text-stone-900">{l.action}</td>
                  <td className="py-3 px-4 font-mono text-stone-600">
                    {l.entityType} ({l.entityId.slice(0, 10)}…)
                  </td>
                  <td className="py-3 px-4 text-stone-600">
                    {l.reason || (l.afterValue ? JSON.stringify(l.afterValue) : "—")}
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
    </AdminLayout>
  );
}
