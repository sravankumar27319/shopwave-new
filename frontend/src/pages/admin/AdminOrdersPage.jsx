import { useState, useEffect } from "react";
import { Search, Eye, Truck, Loader2, AlertCircle, CheckCircle2, X } from "lucide-react";
import AdminLayout from "../../components/admin/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import { useDebouncedValue } from "../../hooks/useProductQueries";
import * as shopApi from "../../api/shopApi";

const VALID_TRANSITIONS = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export default function AdminOrdersPage() {
  const { token } = useAuth();
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 350);
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [trackingForm, setTrackingForm] = useState({ carrier: "", trackingNumber: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    loadOrders();
  }, [debouncedSearch, statusFilter, paymentFilter, page]);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await shopApi.getAdminOrders(
        {
          page,
          limit: 20,
          search: debouncedSearch || undefined,
          status: statusFilter,
          paymentStatus: paymentFilter,
        },
        token
      );
      setOrders(res?.data?.orders || []);
      setPagination(res?.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || "Failed to load orders.");
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (orderId, newStatus) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await shopApi.updateAdminOrderStatus(orderId, { status: newStatus }, token);
      setSuccess(`Order updated to ${newStatus}.`);
      setSelectedOrder(null);
      await loadOrders();
    } catch (err) {
      setError(err.message || "Failed to update order status.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTracking = async (e) => {
    e.preventDefault();
    if (!selectedOrder || busy) return;
    setBusy(true);
    setError("");
    try {
      await shopApi.updateAdminOrderTracking(selectedOrder.id, trackingForm, token);
      setSuccess("Shipment tracking updated.");
      setSelectedOrder(null);
      await loadOrders();
    } catch (err) {
      setError(err.message || "Failed to update tracking.");
    } finally {
      setBusy(false);
    }
  };

  const openOrder = (o) => {
    setSelectedOrder(o);
    setTrackingForm({
      carrier: o.carrier || "",
      trackingNumber: o.trackingNumber || "",
    });
  };

  return (
    <AdminLayout
      title="Order Management"
      subtitle="Search orders, validate status transitions, and manage shipment tracking."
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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Order #, customer name or email..."
            className="w-full border border-stone-200 pl-9 pr-3 py-2 text-xs bg-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="border border-stone-200 px-3 py-2 text-xs bg-white"
        >
          <option value="all">All Order Statuses</option>
          {["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => {
            setPaymentFilter(e.target.value);
            setPage(1);
          }}
          className="border border-stone-200 px-3 py-2 text-xs bg-white"
        >
          <option value="all">All Payment Statuses</option>
          {["PENDING", "SUCCESS", "FAILED", "REFUNDED"].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-stone-200 rounded-xs overflow-x-auto">
        {loading ? (
          <div className="py-16 text-center text-stone-400 text-xs flex items-center justify-center gap-2">
            <Loader2 size={16} className="animate-spin" /> Loading orders...
          </div>
        ) : orders.length === 0 ? (
          <div className="py-16 text-center text-stone-400 text-sm">No orders found.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Order #</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-3 px-4 font-mono font-semibold text-stone-900">
                    #{o.orderNumber}
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-medium text-stone-800">{o.customer?.name}</span>
                    <span className="block text-[11px] text-stone-400">{o.customer?.email}</span>
                  </td>
                  <td className="py-3 px-4 font-semibold">{o.status}</td>
                  <td className="py-3 px-4">{o.payment?.status || "PENDING"}</td>
                  <td className="py-3 px-4 text-right font-semibold">
                    ₹{o.totalAmount.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-stone-500">
                    {new Date(o.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => openOrder(o)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-stone-300 text-stone-700 hover:bg-stone-50"
                    >
                      <Eye size={12} /> Details
                    </button>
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

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 flex items-center justify-center p-4">
          <div className="bg-white max-w-2xl w-full p-6 rounded-xs shadow-xl max-h-[90vh] overflow-y-auto space-y-5 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="font-display text-xl text-stone-900">
                  Order #{selectedOrder.orderNumber}
                </h3>
                <p className="text-stone-400">
                  Status: <strong className="text-stone-800">{selectedOrder.status}</strong> · Payment:{" "}
                  <strong className="text-stone-800">{selectedOrder.payment?.status || "PENDING"}</strong>
                </p>
              </div>
              <button type="button" onClick={() => setSelectedOrder(null)}>
                <X size={18} />
              </button>
            </div>

            {/* Status Transitions */}
            {(VALID_TRANSITIONS[selectedOrder.status] || []).length > 0 && (
              <div className="bg-stone-50 p-3 border border-stone-200 flex flex-wrap items-center gap-2">
                <span className="font-semibold text-stone-700 mr-2">Transition Status:</span>
                {VALID_TRANSITIONS[selectedOrder.status].map((nextStatus) => (
                  <button
                    key={nextStatus}
                    type="button"
                    disabled={busy}
                    onClick={() => handleStatusChange(selectedOrder.id, nextStatus)}
                    className={`px-3 py-1.5 font-semibold border ${
                      nextStatus === "CANCELLED"
                        ? "border-rose-300 text-rose-700 hover:bg-rose-50"
                        : "bg-stone-900 text-white border-stone-900 hover:bg-amber-700"
                    }`}
                  >
                    Mark {nextStatus}
                  </button>
                ))}
              </div>
            )}

            {/* Items */}
            <div>
              <h4 className="font-semibold uppercase tracking-wider text-stone-500 mb-2">
                Items ({selectedOrder.items?.length || 0})
              </h4>
              <div className="divide-y divide-stone-100 border border-stone-200">
                {selectedOrder.items?.map((item) => (
                  <div key={item.id} className="p-2.5 flex justify-between">
                    <span>
                      {item.productName} × {item.quantity}
                    </span>
                    <span className="font-semibold">₹{item.subtotal.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Tracking Form */}
            <form onSubmit={handleSaveTracking} className="bg-stone-50 p-3 border border-stone-200 space-y-2">
              <h4 className="font-semibold flex items-center gap-1.5 text-stone-800">
                <Truck size={14} /> Shipment Tracking
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  required
                  type="text"
                  placeholder="Carrier (e.g. BlueDart)"
                  value={trackingForm.carrier}
                  onChange={(e) => setTrackingForm({ ...trackingForm, carrier: e.target.value })}
                  className="border border-stone-300 px-2.5 py-1.5 bg-white"
                />
                <input
                  required
                  type="text"
                  placeholder="Tracking Number"
                  value={trackingForm.trackingNumber}
                  onChange={(e) =>
                    setTrackingForm({ ...trackingForm, trackingNumber: e.target.value })
                  }
                  className="border border-stone-300 px-2.5 py-1.5 bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="bg-stone-900 text-white px-4 py-1.5 font-semibold hover:bg-amber-700"
              >
                Save Tracking
              </button>
            </form>

            {/* Status History */}
            {selectedOrder.statusHistory?.length > 0 && (
              <div>
                <h4 className="font-semibold uppercase tracking-wider text-stone-500 mb-2">
                  Status History
                </h4>
                <div className="space-y-1.5">
                  {selectedOrder.statusHistory.map((h) => (
                    <div key={h.id} className="flex justify-between text-stone-600">
                      <span>
                        <strong>{h.status}</strong> — {h.note}
                      </span>
                      <span className="text-stone-400">
                        {new Date(h.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
