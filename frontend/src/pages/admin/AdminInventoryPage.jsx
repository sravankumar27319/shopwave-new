import { useState, useEffect } from "react";
import {
  Search,
  Download,
  History,
  SlidersHorizontal,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
} from "lucide-react";
import AdminLayout from "../../components/admin/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import { useDebouncedValue } from "../../hooks/useProductQueries";
import * as shopApi from "../../api/shopApi";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "available", label: "Available" },
  { value: "low_stock", label: "Low Stock" },
  { value: "out_of_stock", label: "Out of Stock" },
];

export default function AdminInventoryPage() {
  const { token } = useAuth();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 350);
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Adjustment modal
  const [adjustItem, setAdjustItem] = useState(null);
  const [adjustForm, setAdjustForm] = useState({
    type: "RESTOCK",
    quantity: "10",
    lowStockThreshold: "5",
    reason: "",
  });
  const [submitting, setSubmitting] = useState(false);

  // History modal
  const [historyItem, setHistoryItem] = useState(null);
  const [movements, setMovements] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    loadInventory();
  }, [debouncedSearch, filter, page]);

  const loadInventory = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await shopApi.getAdminInventory(
        { page, limit: 20, search: debouncedSearch || undefined, filter },
        token
      );
      setItems(res?.data?.items || []);
      setPagination(res?.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || "Failed to load inventory.");
    } finally {
      setLoading(false);
    }
  };

  const openAdjustModal = (item) => {
    setAdjustItem(item);
    setAdjustForm({
      type: "RESTOCK",
      quantity: "10",
      lowStockThreshold: String(item.lowStockThreshold ?? 5),
      reason: "",
    });
    setError("");
    setSuccess("");
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!adjustItem || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await shopApi.adjustAdminInventory(
        adjustItem.productId,
        {
          type: adjustForm.type,
          quantity: adjustForm.type === "THRESHOLD" ? undefined : Number(adjustForm.quantity),
          lowStockThreshold:
            adjustForm.type === "THRESHOLD"
              ? Number(adjustForm.lowStockThreshold)
              : undefined,
          reason: adjustForm.reason.trim(),
        },
        token
      );
      setSuccess(`Inventory updated for "${adjustItem.name}".`);
      setAdjustItem(null);
      await loadInventory();
    } catch (err) {
      setError(err.message || "Failed to update inventory.");
    } finally {
      setSubmitting(false);
    }
  };

  const openHistoryModal = async (item) => {
    setHistoryItem(item);
    setLoadingHistory(true);
    setMovements([]);
    try {
      const res = await shopApi.getInventoryMovements(item.productId, token);
      setMovements(res?.data || []);
    } catch (err) {
      setError(err.message || "Failed to load movement history.");
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const csv = await shopApi.exportInventoryCsv(token);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "shopwave-inventory.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || "Failed to export CSV.");
    }
  };

  return (
    <AdminLayout
      title="Inventory Management"
      subtitle="Monitor sellable stock, active reservations, thresholds, and movement history."
      actions={
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
        >
          <Download size={14} /> Export CSV
        </button>
      }
    >

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xs flex items-center gap-2">
          <AlertCircle size={15} className="text-rose-600" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3 bg-green-50 border border-green-200 text-green-800 text-xs rounded-xs flex items-center gap-2">
          <CheckCircle2 size={15} className="text-green-600" />
          <span>{success}</span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row gap-3 justify-between">
        <div className="relative w-full md:w-80">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by product name or SKU..."
            className="w-full border border-stone-200 pl-9 pr-3 py-2 text-sm bg-white focus:outline-none focus:border-stone-400"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => {
                setFilter(f.value);
                setPage(1);
              }}
              className={`px-3.5 py-2 text-xs font-semibold border whitespace-nowrap ${
                filter === f.value
                  ? "bg-stone-900 text-white border-stone-900"
                  : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-white border border-stone-200 overflow-x-auto rounded-xs">
        {loading ? (
          <div className="py-16 text-center text-stone-400 text-xs flex items-center justify-center gap-2">
            <Loader2 size={18} className="animate-spin" /> Loading inventory...
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center text-stone-400 text-sm">
            No inventory records match your filter.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4 text-right">Reserved</th>
                <th className="py-3 px-4 text-right">Sold</th>
                <th className="py-3 px-4 text-right">Available</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {items.map((item) => (
                <tr key={item.productId} className="hover:bg-stone-50/50">
                  <td className="py-3 px-4 font-semibold text-stone-900">
                    {item.name}
                    <span className="block text-[11px] font-normal text-stone-400">
                      {item.categoryName}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-stone-600">{item.sku}</td>
                  <td className="py-3 px-4 text-right">{item.totalStock}</td>
                  <td className="py-3 px-4 text-right text-amber-700 font-medium">
                    {item.reservedStock}
                  </td>
                  <td className="py-3 px-4 text-right text-stone-600">{item.soldStock}</td>
                  <td className="py-3 px-4 text-right font-bold text-stone-900">
                    {item.availableStock}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-block px-2 py-0.5 text-[10px] font-semibold uppercase rounded-xs ${
                        item.displayStatus === "OUT_OF_STOCK"
                          ? "bg-rose-50 text-rose-700"
                          : item.displayStatus === "LOW_STOCK"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-green-50 text-green-700"
                      }`}
                    >
                      {item.displayLabel}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openAdjustModal(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-stone-300 text-stone-700 hover:bg-stone-100"
                    >
                      <SlidersHorizontal size={12} /> Adjust
                    </button>
                    <button
                      type="button"
                      onClick={() => openHistoryModal(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-stone-200 text-stone-600 hover:bg-stone-100"
                    >
                      <History size={12} /> History
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={page <= 1}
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
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 border border-stone-200 text-xs disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      {/* Adjust Stock Modal */}
      {adjustItem && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full p-6 rounded-xs shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl text-stone-900">
                Adjust Stock: {adjustItem.name}
              </h3>
              <button type="button" onClick={() => setAdjustItem(null)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Action Type</label>
                <select
                  value={adjustForm.type}
                  onChange={(e) => setAdjustForm({ ...adjustForm, type: e.target.value })}
                  className="w-full border border-stone-300 px-3 py-2 bg-white"
                >
                  <option value="RESTOCK">Restock (+)</option>
                  <option value="DAMAGED">Damaged (-)</option>
                  <option value="RETURN">Customer Return (+)</option>
                  <option value="ADJUSTMENT">Manual Adjustment (+/-)</option>
                  <option value="THRESHOLD">Low-Stock Threshold</option>
                </select>
              </div>

              {adjustForm.type === "THRESHOLD" ? (
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Low-Stock Threshold
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={adjustForm.lowStockThreshold}
                    onChange={(e) =>
                      setAdjustForm({ ...adjustForm, lowStockThreshold: e.target.value })
                    }
                    className="w-full border border-stone-300 px-3 py-2"
                  />
                </div>
              ) : (
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Quantity</label>
                  <input
                    required
                    type="number"
                    value={adjustForm.quantity}
                    onChange={(e) =>
                      setAdjustForm({ ...adjustForm, quantity: e.target.value })
                    }
                    className="w-full border border-stone-300 px-3 py-2"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-stone-700 mb-1">Reason *</label>
                <input
                  required
                  type="text"
                  value={adjustForm.reason}
                  onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                  placeholder="e.g. Supplier shipment #402"
                  className="w-full border border-stone-300 px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setAdjustItem(null)}
                  className="px-4 py-2 border border-stone-200 text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-stone-900 text-white font-semibold hover:bg-amber-700 disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Save Change"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Movement History Modal */}
      {historyItem && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 flex items-center justify-center p-4">
          <div className="bg-white max-w-2xl w-full p-6 rounded-xs shadow-xl max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl text-stone-900">
                Movement History: {historyItem.name}
              </h3>
              <button type="button" onClick={() => setHistoryItem(null)}>
                <X size={18} />
              </button>
            </div>

            {loadingHistory ? (
              <div className="py-10 text-center text-xs text-stone-400">Loading history...</div>
            ) : movements.length === 0 ? (
              <p className="text-xs text-stone-500 py-6 text-center">
                No inventory movements recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-stone-100 text-xs">
                {movements.map((m) => (
                  <div key={m.id} className="py-2.5 flex items-center justify-between gap-4">
                    <div>
                      <span className="font-semibold text-stone-900">{m.type}</span>
                      <span className="text-stone-500 ml-2">({m.quantity} units)</span>
                      <p className="text-stone-500">{m.reason}</p>
                    </div>
                    <div className="text-right text-stone-400">
                      <p className="text-stone-700">
                        {m.previousAvailable} → {m.newAvailable}
                      </p>
                      <p>{new Date(m.createdAt).toLocaleString()}</p>
                    </div>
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
