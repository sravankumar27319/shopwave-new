import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Image as ImageIcon,
  Archive,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
} from "lucide-react";
import AdminLayout from "../../components/admin/AdminLayout";
import ProductImageManager from "../../components/admin/ProductImageManager";
import { useAuth } from "../../context/AuthContext";
import { useDebouncedValue, productKeys } from "../../hooks/useProductQueries";
import * as shopApi from "../../api/shopApi";

export default function AdminProductsPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 350);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    categoryId: "",
    sku: "",
    price: "",
    originalPrice: "",
    stock: "20",
    badge: "",
    colors: "",
    sizes: "",
    features: "",
    description: "",
    isActive: true,
  });

  // Gallery Modal
  const [galleryProduct, setGalleryProduct] = useState(null);
  const [gallery, setGallery] = useState([]);
  const [loadingGallery, setLoadingGallery] = useState(false);

  useEffect(() => {
    shopApi
      .getAdminCategories(token)
      .then((res) => {
        const list = res?.data || [];
        setCategories(list);
        if (list.length > 0) {
          setForm((f) => ({ ...f, categoryId: f.categoryId || list[0].id }));
        }
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    loadProducts();
  }, [debouncedSearch, categoryFilter, statusFilter, sort, page]);

  const loadProducts = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await shopApi.getAdminProductsList(
        {
          page,
          limit: 15,
          search: debouncedSearch || undefined,
          category: categoryFilter !== "all" ? categoryFilter : undefined,
          status: statusFilter,
          sort,
        },
        token
      );
      setProducts(res?.data?.products || []);
      setPagination(res?.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || "Failed to load products.");
    } finally {
      setLoading(false);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: "",
      categoryId: categories[0]?.id || "",
      sku: "",
      price: "",
      originalPrice: "",
      stock: "20",
      badge: "",
      colors: "",
      sizes: "",
      features: "",
      description: "",
      isActive: true,
    });
    setFormOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name,
      categoryId: p.category?.id || categories[0]?.id || "",
      sku: p.sku,
      price: String(p.price),
      originalPrice: String(p.originalPrice || p.price),
      stock: String(p.stock ?? 0),
      badge: p.badge || "",
      colors: (p.colors || []).join(", "),
      sizes: (p.sizes || []).join(", "),
      features: (p.features || []).join(", "),
      description: p.description || "",
      isActive: p.isActive !== false,
    });
    setFormOpen(true);
  };

  const parseCsvList = (str) =>
    str
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const payload = {
        name: form.name.trim(),
        categoryId: form.categoryId,
        sku: form.sku.trim(),
        price: Number(form.price),
        originalPrice: form.originalPrice ? Number(form.originalPrice) : Number(form.price),
        badge: form.badge.trim() || null,
        colors: parseCsvList(form.colors),
        sizes: parseCsvList(form.sizes),
        features: parseCsvList(form.features),
        description: form.description.trim() || undefined,
        ...(editing ? { isActive: form.isActive } : { stock: Number(form.stock || 0) }),
      };

      if (editing) {
        await shopApi.updateAdminProduct(editing.id, payload, token);
        setSuccess(`Product "${payload.name}" updated.`);
      } else {
        const res = await shopApi.createAdminProductFull(payload, token);
        setSuccess(`Product "${payload.name}" created. You can now upload images.`);
        if (res?.data) openGallery(res.data);
      }

      queryClient.invalidateQueries({ queryKey: productKeys.all });
      setFormOpen(false);
      await loadProducts();
    } catch (err) {
      setError(err.message || "Failed to save product.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleArchive = async (p) => {
    setError("");
    setSuccess("");
    try {
      await shopApi.updateAdminProduct(p.id, { isActive: !p.isActive }, token);
      queryClient.invalidateQueries({ queryKey: productKeys.all });
      setSuccess(`Product "${p.name}" ${p.isActive ? "archived" : "published"}.`);
      await loadProducts();
    } catch (err) {
      setError(err.message || "Failed to update product status.");
    }
  };

  const handleDelete = async (p) => {
    if (!confirm(`Delete "${p.name}"? Products with order history cannot be deleted.`)) return;
    setError("");
    setSuccess("");
    try {
      await shopApi.deleteAdminProduct(p.id, token);
      queryClient.invalidateQueries({ queryKey: productKeys.all });
      setSuccess(`Product "${p.name}" deleted.`);
      await loadProducts();
    } catch (err) {
      setError(err.message || "Failed to delete product.");
    }
  };

  const openGallery = async (p) => {
    setGalleryProduct(p);
    setLoadingGallery(true);
    try {
      const res = await shopApi.getProductImages(p.id);
      setGallery(res?.data || []);
    } catch {
      setGallery([]);
    } finally {
      setLoadingGallery(false);
    }
  };

  const handleGalleryChange = (updated) => {
    setGallery(updated);
    queryClient.invalidateQueries({ queryKey: productKeys.all });
    loadProducts();
  };

  return (
    <AdminLayout
      title="Product Management"
      subtitle="Create, edit, archive, price, and manage Cloudinary image galleries."
      actions={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 bg-stone-900 text-white px-4 py-2 text-xs font-semibold hover:bg-amber-700"
        >
          <Plus size={14} /> New Product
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

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name or SKU..."
            className="w-full border border-stone-200 pl-9 pr-3 py-2 text-xs bg-white"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="border border-stone-200 px-3 py-2 text-xs bg-white"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="border border-stone-200 px-3 py-2 text-xs bg-white"
        >
          <option value="all">All Statuses</option>
          <option value="active">Published</option>
          <option value="archived">Archived</option>
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="border border-stone-200 px-3 py-2 text-xs bg-white"
        >
          <option value="newest">Newest</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="stock_asc">Lowest Stock</option>
          <option value="name_asc">Name A–Z</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-stone-200 rounded-xs overflow-x-auto">
        {loading ? (
          <div className="py-16 text-center text-stone-400 text-xs flex items-center justify-center gap-2">
            <Loader2 size={16} className="animate-spin" /> Loading products...
          </div>
        ) : products.length === 0 ? (
          <div className="py-16 text-center text-stone-400 text-sm">No products found.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Price</th>
                <th className="py-3 px-4 text-right">Stock</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={p.image || "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=100&q=60"}
                        alt={p.name}
                        className="w-10 h-12 object-cover bg-stone-100 flex-none"
                      />
                      <div>
                        <p className="font-semibold text-stone-900">{p.name}</p>
                        {p.badge && (
                          <span className="text-[10px] bg-stone-100 px-1.5 py-0.5 text-stone-600">
                            {p.badge}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-stone-500">{p.sku}</td>
                  <td className="py-3 px-4">{p.category?.name || "—"}</td>
                  <td className="py-3 px-4 text-right font-semibold">
                    ₹{Number(p.price).toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right">{p.stock}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-semibold uppercase rounded-xs ${
                        p.isActive ? "bg-green-50 text-green-700" : "bg-stone-100 text-stone-500"
                      }`}
                    >
                      {p.isActive ? "Published" : "Archived"}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openGallery(p)}
                      className="inline-flex items-center gap-1 px-2 py-1 border border-stone-300 text-stone-700 hover:bg-stone-50"
                      title="Manage Images"
                    >
                      <ImageIcon size={12} /> Images
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="inline-flex items-center gap-1 px-2 py-1 border border-stone-300 text-stone-700 hover:bg-stone-50"
                    >
                      <Edit3 size={12} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleArchive(p)}
                      className="inline-flex items-center gap-1 px-2 py-1 border border-stone-200 text-stone-600 hover:bg-stone-50"
                    >
                      <Archive size={12} /> {p.isActive ? "Archive" : "Publish"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p)}
                      className="inline-flex items-center gap-1 px-2 py-1 border border-rose-200 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 size={12} />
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

      {/* Create / Edit Product Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 flex items-center justify-center p-4">
          <div className="bg-white max-w-2xl w-full p-6 rounded-xs shadow-xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl text-stone-900">
                {editing ? `Edit Product: ${editing.name}` : "Create New Product"}
              </h3>
              <button type="button" onClick={() => setFormOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Name *</label>
                  <input
                    required
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full border border-stone-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Category *</label>
                  <select
                    required
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="w-full border border-stone-300 px-3 py-2 bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">SKU *</label>
                  <input
                    required
                    type="text"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="w-full border border-stone-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Badge</label>
                  <input
                    type="text"
                    value={form.badge}
                    onChange={(e) => setForm({ ...form, badge: e.target.value })}
                    placeholder="Bestseller, New, Premium..."
                    className="w-full border border-stone-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Price (₹) *</label>
                  <input
                    required
                    type="number"
                    min="1"
                    step="0.01"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full border border-stone-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Original Price (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={form.originalPrice}
                    onChange={(e) => setForm({ ...form, originalPrice: e.target.value })}
                    className="w-full border border-stone-300 px-3 py-2"
                  />
                </div>
                {!editing && (
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Initial Stock
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.stock}
                      onChange={(e) => setForm({ ...form, stock: e.target.value })}
                      className="w-full border border-stone-300 px-3 py-2"
                    />
                  </div>
                )}
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Sizes (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={form.sizes}
                    onChange={(e) => setForm({ ...form, sizes: e.target.value })}
                    placeholder="XS, S, M, L, XL"
                    className="w-full border border-stone-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Colors (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={form.colors}
                    onChange={(e) => setForm({ ...form, colors: e.target.value })}
                    placeholder="#1c1917, #c9a882"
                    className="w-full border border-stone-300 px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Features (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.features}
                  onChange={(e) => setForm({ ...form, features: e.target.value })}
                  className="w-full border border-stone-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full border border-stone-300 px-3 py-2"
                />
              </div>
              {editing && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    className="accent-stone-900"
                  />
                  Published (visible on storefront)
                </label>
              )}
              <div className="flex justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 border border-stone-200 text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-stone-900 text-white font-semibold hover:bg-amber-700 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cloudinary Image Gallery Modal */}
      {galleryProduct && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 flex items-center justify-center p-4">
          <div className="bg-white max-w-4xl w-full p-6 rounded-xs shadow-xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="font-display text-xl text-stone-900">
                  Image Gallery: {galleryProduct.name}
                </h3>
                <p className="text-xs text-stone-400 font-mono">{galleryProduct.sku}</p>
              </div>
              <button type="button" onClick={() => setGalleryProduct(null)}>
                <X size={18} />
              </button>
            </div>
            {loadingGallery ? (
              <div className="py-12 text-center text-xs text-stone-400">Loading gallery...</div>
            ) : (
              <ProductImageManager
                productId={galleryProduct.id}
                images={gallery}
                onGalleryChange={handleGalleryChange}
              />
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
