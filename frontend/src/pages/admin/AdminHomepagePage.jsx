import { useState, useEffect } from "react";
import { Plus, Edit3, Trash2, Loader2, AlertCircle, CheckCircle2, X } from "lucide-react";
import AdminLayout from "../../components/admin/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import * as shopApi from "../../api/shopApi";

export default function AdminHomepagePage() {
  const { token } = useAuth();
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    type: "BANNER",
    title: "",
    subtitle: "",
    ctaText: "Shop Now",
    ctaLink: "/products",
    imageUrl: "",
    categorySlug: "",
    sortOrder: "0",
    isActive: true,
  });

  useEffect(() => {
    loadSections();
  }, []);

  const loadSections = async () => {
    setLoading(true);
    try {
      const res = await shopApi.getAdminHomepageSections(token);
      setSections(res?.data || []);
    } catch (err) {
      setError(err.message || "Failed to load homepage sections.");
    } finally {
      setLoading(false);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      type: "BANNER",
      title: "",
      subtitle: "",
      ctaText: "Shop Now",
      ctaLink: "/products",
      imageUrl: "",
      categorySlug: "",
      sortOrder: "0",
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (s) => {
    setEditing(s);
    setForm({
      type: s.type,
      title: s.title,
      subtitle: s.subtitle || "",
      ctaText: s.ctaText || "",
      ctaLink: s.ctaLink || "",
      imageUrl: s.imageUrl || "",
      categorySlug: s.categorySlug || "",
      sortOrder: String(s.sortOrder ?? 0),
      isActive: s.isActive ?? true,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const payload = {
        type: form.type,
        title: form.title.trim(),
        subtitle: form.subtitle.trim() || null,
        ctaText: form.ctaText.trim() || null,
        ctaLink: form.ctaLink.trim() || null,
        imageUrl: form.imageUrl.trim() || null,
        categorySlug: form.categorySlug.trim() || null,
        sortOrder: Number(form.sortOrder || 0),
        isActive: form.isActive,
      };
      if (editing) {
        await shopApi.updateAdminHomepageSection(editing.id, payload, token);
        setSuccess("Homepage section updated.");
      } else {
        await shopApi.createAdminHomepageSection(payload, token);
        setSuccess("Homepage section created.");
      }
      setModalOpen(false);
      await loadSections();
    } catch (err) {
      setError(err.message || "Failed to save section.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s) => {
    if (!confirm(`Delete section "${s.title}"?`)) return;
    try {
      await shopApi.deleteAdminHomepageSection(s.id, token);
      setSuccess("Section deleted.");
      await loadSections();
    } catch (err) {
      setError(err.message || "Failed to delete section.");
    }
  };

  return (
    <AdminLayout
      title="Homepage & Promotions"
      subtitle="Manage storefront hero banners, promotional blocks, and section ordering."
      actions={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 bg-stone-900 text-white px-4 py-2 text-xs font-semibold hover:bg-amber-700"
        >
          <Plus size={14} /> New Section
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

      <div className="bg-white border border-stone-200 rounded-xs overflow-x-auto">
        {loading ? (
          <div className="py-16 text-center text-stone-400 text-xs flex items-center justify-center gap-2">
            <Loader2 size={16} className="animate-spin" /> Loading homepage sections...
          </div>
        ) : sections.length === 0 ? (
          <div className="py-14 text-center text-stone-400 text-xs">
            No custom sections configured yet. Storefront uses default banners until you add one.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {sections.map((s) => (
                <tr key={s.id}>
                  <td className="py-3 px-4 font-mono">{s.sortOrder}</td>
                  <td className="py-3 px-4 font-semibold">{s.type}</td>
                  <td className="py-3 px-4">
                    <span className="font-semibold text-stone-900">{s.title}</span>
                    {s.subtitle && <span className="block text-stone-400">{s.subtitle}</span>}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-semibold uppercase rounded-xs ${
                        s.isActive ? "bg-green-50 text-green-700" : "bg-stone-100 text-stone-500"
                      }`}
                    >
                      {s.isActive ? "Published" : "Hidden"}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-stone-300 text-stone-700 hover:bg-stone-50"
                    >
                      <Edit3 size={12} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(s)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-rose-200 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 size={12} /> Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 flex items-center justify-center p-4">
          <div className="bg-white max-w-lg w-full p-6 rounded-xs shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl text-stone-900">
                {editing ? "Edit Section" : "New Homepage Section"}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Type</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="w-full border border-stone-300 px-3 py-2 bg-white"
                  >
                    <option value="BANNER">Hero Banner</option>
                    <option value="PROMO">Promotional Block</option>
                    <option value="FEATURED_CATEGORIES">Featured Categories</option>
                    <option value="FEATURED_PRODUCTS">Featured Products</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Sort Order</label>
                  <input
                    type="number"
                    min="0"
                    value={form.sortOrder}
                    onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                    className="w-full border border-stone-300 px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Title *</label>
                <input
                  required
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full border border-stone-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Subtitle</label>
                <input
                  type="text"
                  value={form.subtitle}
                  onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                  className="w-full border border-stone-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">CTA Text</label>
                  <input
                    type="text"
                    value={form.ctaText}
                    onChange={(e) => setForm({ ...form, ctaText: e.target.value })}
                    className="w-full border border-stone-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Category Slug / Link</label>
                  <input
                    type="text"
                    value={form.categorySlug}
                    onChange={(e) => setForm({ ...form, categorySlug: e.target.value })}
                    placeholder="women, men, kids..."
                    className="w-full border border-stone-300 px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Image URL</label>
                <input
                  type="url"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  className="w-full border border-stone-300 px-3 py-2"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="accent-stone-900"
                />
                Published
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-stone-200 text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-stone-900 text-white font-semibold hover:bg-amber-700"
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
