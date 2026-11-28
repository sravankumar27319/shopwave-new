import { useState, useRef } from "react";
import {
  Upload,
  Star,
  Trash2,
  RefreshCw,
  ArrowLeft,
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import * as shopApi from "../../api/shopApi";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export default function ProductImageManager({ productId, images = [], onGalleryChange }) {
  const { token } = useAuth();
  const fileInputRef = useRef(null);
  const replaceInputRef = useRef(null);

  const [pendingFiles, setPendingFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [makeFirstPrimary, setMakeFirstPrimary] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [busyImageId, setBusyImageId] = useState(null);
  const [replaceTargetId, setReplaceTargetId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const validateFiles = (fileList) => {
    const valid = [];
    for (const file of fileList) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setError(`"${file.name}" is not a supported format. Use JPEG, PNG, or WebP.`);
        return null;
      }
      if (file.size > MAX_FILE_SIZE) {
        setError(`"${file.name}" exceeds the 5 MB file size limit.`);
        return null;
      }
      valid.push(file);
    }
    return valid;
  };

  const handleFileSelect = (e) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = "";
    if (selected.length === 0) return;

    setError("");
    setSuccess("");
    const valid = validateFiles(selected);
    if (!valid) return;

    const newPreviews = valid.map((file) => ({
      name: file.name,
      size: file.size,
      url: URL.createObjectURL(file),
    }));

    setPendingFiles(valid);
    setPreviews(newPreviews);
  };

  const clearPending = () => {
    previews.forEach((p) => URL.revokeObjectURL(p.url));
    setPendingFiles([]);
    setPreviews([]);
  };

  const handleUpload = async () => {
    if (!productId || pendingFiles.length === 0 || uploading) return;

    setUploading(true);
    setUploadProgress(0);
    setError("");
    setSuccess("");

    try {
      const res =
        pendingFiles.length === 1
          ? await shopApi.uploadProductImage(
              productId,
              pendingFiles[0],
              { isPrimary: makeFirstPrimary, onProgress: setUploadProgress },
              token
            )
          : await shopApi.uploadProductImages(
              productId,
              pendingFiles,
              { isPrimary: makeFirstPrimary, onProgress: setUploadProgress },
              token
            );

      const updatedGallery = res?.data || [];
      onGalleryChange?.(updatedGallery);
      clearPending();
      setMakeFirstPrimary(false);
      setSuccess("Image(s) uploaded to Cloudinary successfully.");
    } catch (err) {
      setError(err.message || "Failed to upload image(s).");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleSetPrimary = async (imageId) => {
    if (busyImageId || uploading) return;
    setBusyImageId(imageId);
    setError("");
    setSuccess("");
    try {
      const res = await shopApi.setPrimaryProductImage(productId, imageId, token);
      onGalleryChange?.(res?.data || []);
      setSuccess("Primary image updated.");
    } catch (err) {
      setError(err.message || "Failed to update primary image.");
    } finally {
      setBusyImageId(null);
    }
  };

  const handleDelete = async (imageId) => {
    if (busyImageId || uploading) return;
    if (!confirm("Delete this image from Cloudinary and remove it from the product?")) return;

    setBusyImageId(imageId);
    setError("");
    setSuccess("");
    try {
      const res = await shopApi.deleteProductImage(productId, imageId, token);
      onGalleryChange?.(res?.data || []);
      setSuccess("Image deleted.");
    } catch (err) {
      setError(err.message || "Failed to delete image.");
    } finally {
      setBusyImageId(null);
    }
  };

  const triggerReplace = (imageId) => {
    if (busyImageId || uploading) return;
    setReplaceTargetId(imageId);
    replaceInputRef.current?.click();
  };

  const handleReplaceFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const targetId = replaceTargetId;
    setReplaceTargetId(null);

    if (!file || !targetId) return;
    setError("");
    setSuccess("");

    const valid = validateFiles([file]);
    if (!valid) return;

    setBusyImageId(targetId);
    setUploadProgress(0);
    try {
      const res = await shopApi.replaceProductImage(
        productId,
        targetId,
        file,
        { onProgress: setUploadProgress },
        token
      );
      onGalleryChange?.(res?.data || []);
      setSuccess("Image replaced successfully.");
    } catch (err) {
      setError(err.message || "Failed to replace image.");
    } finally {
      setBusyImageId(null);
      setUploadProgress(0);
    }
  };

  const handleMove = async (index, direction) => {
    if (busyImageId || uploading) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= images.length) return;

    const reordered = [...images];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    setBusyImageId(moved.id);
    setError("");
    setSuccess("");
    try {
      const res = await shopApi.reorderProductImages(
        productId,
        reordered.map((img) => img.id),
        token
      );
      onGalleryChange?.(res?.data || []);
      setSuccess("Gallery order updated.");
    } catch (err) {
      setError(err.message || "Failed to reorder images.");
    } finally {
      setBusyImageId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Status Messages */}
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xs flex items-center gap-2">
          <AlertCircle size={15} className="flex-none text-rose-600" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3 bg-green-50 border border-green-200 text-green-800 text-xs rounded-xs flex items-center gap-2">
          <CheckCircle2 size={15} className="flex-none text-green-600" />
          <span>{success}</span>
        </div>
      )}

      {/* Upload Dropzone */}
      <div className="border-2 border-dashed border-stone-200 hover:border-stone-400 transition-colors p-6 text-center bg-stone-50/60 rounded-xs">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={handleFileSelect}
          className="hidden"
          disabled={uploading}
        />
        <input
          ref={replaceInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleReplaceFileChange}
          className="hidden"
          disabled={uploading || Boolean(busyImageId)}
        />

        <Upload size={24} className="mx-auto text-stone-400 mb-2" />
        <p className="text-sm font-medium text-stone-800">
          Upload Product Images to Cloudinary
        </p>
        <p className="text-xs text-stone-400 mt-1 mb-4">
          JPEG, PNG, or WebP up to 5 MB each (max 10 per batch)
        </p>
        <button
          type="button"
          disabled={uploading || !productId}
          onClick={() => fileInputRef.current?.click()}
          className="bg-stone-900 text-white px-5 py-2 text-xs font-semibold hover:bg-amber-700 transition-colors disabled:opacity-50"
        >
          Select Images from Device
        </button>
      </div>

      {/* Pending Upload Previews */}
      {previews.length > 0 && (
        <div className="bg-white border border-stone-200 p-4 rounded-xs space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-700">
              Ready to Upload ({previews.length})
            </h4>
            <button
              type="button"
              onClick={clearPending}
              disabled={uploading}
              className="text-xs text-stone-400 hover:text-stone-700 flex items-center gap-1"
            >
              <X size={13} /> Clear
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {previews.map((p, idx) => (
              <div key={idx} className="border border-stone-100 bg-stone-50 p-1.5">
                <img
                  src={p.url}
                  alt={p.name}
                  className="w-full aspect-square object-cover"
                />
                <p className="text-[11px] text-stone-600 truncate mt-1">{p.name}</p>
              </div>
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={makeFirstPrimary}
              onChange={(e) => setMakeFirstPrimary(e.target.checked)}
              disabled={uploading}
              className="accent-stone-900"
            />
            Set first uploaded image as primary product image
          </label>

          {uploading && (
            <div className="space-y-1">
              <div className="w-full bg-stone-100 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-amber-600 h-full transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <p className="text-[11px] text-stone-500 text-right">{uploadProgress}%</p>
            </div>
          )}

          <button
            type="button"
            disabled={uploading}
            onClick={handleUpload}
            className="w-full sm:w-auto bg-amber-700 text-white px-6 py-2.5 text-xs font-semibold hover:bg-amber-800 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {uploading ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Uploading ({uploadProgress}%)...
              </>
            ) : (
              <>
                <Upload size={14} />
                Upload {previews.length} Image{previews.length > 1 ? "s" : ""}
              </>
            )}
          </button>
        </div>
      )}

      {/* Existing Product Gallery */}
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-3">
          Product Gallery ({images.length})
        </h4>

        {images.length === 0 ? (
          <div className="py-10 text-center border border-stone-200 bg-stone-50 rounded-xs">
            <ImageIcon size={28} className="mx-auto text-stone-300 mb-2" />
            <p className="text-xs text-stone-500">No images uploaded for this product yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {images.map((img, idx) => {
              const isBusy = busyImageId === img.id;
              return (
                <div
                  key={img.id}
                  className={`border bg-white rounded-xs overflow-hidden ${
                    img.isPrimary ? "border-amber-600 ring-1 ring-amber-600" : "border-stone-200"
                  }`}
                >
                  <div className="relative aspect-[4/3] bg-stone-50">
                    <img
                      src={img.thumbnailUrl || img.optimizedUrl || img.imageUrl}
                      alt={`Product gallery ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    {img.isPrimary && (
                      <span className="absolute top-2 left-2 bg-amber-600 text-white text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 flex items-center gap-1">
                        <Star size={10} fill="currentColor" /> Primary
                      </span>
                    )}
                    {img.publicId ? (
                      <span className="absolute top-2 right-2 bg-stone-900/75 text-white text-[10px] px-1.5 py-0.5">
                        Cloudinary
                      </span>
                    ) : (
                      <span className="absolute top-2 right-2 bg-stone-500/80 text-white text-[10px] px-1.5 py-0.5">
                        External URL
                      </span>
                    )}

                    {isBusy && (
                      <div className="absolute inset-0 bg-white/75 flex items-center justify-center">
                        <Loader2 size={20} className="animate-spin text-stone-700" />
                      </div>
                    )}
                  </div>

                  <div className="p-3 space-y-2">
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        disabled={img.isPrimary || isBusy || uploading}
                        onClick={() => handleSetPrimary(img.id)}
                        className="text-[11px] font-semibold text-stone-700 hover:text-amber-700 disabled:opacity-40 flex items-center gap-1"
                      >
                        <Star size={12} />
                        {img.isPrimary ? "Primary" : "Set Primary"}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0 || isBusy || uploading}
                          onClick={() => handleMove(idx, -1)}
                          className="p-1 border border-stone-200 text-stone-600 hover:bg-stone-50 disabled:opacity-30"
                          title="Move left"
                        >
                          <ArrowLeft size={12} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === images.length - 1 || isBusy || uploading}
                          onClick={() => handleMove(idx, 1)}
                          className="p-1 border border-stone-200 text-stone-600 hover:bg-stone-50 disabled:opacity-30"
                          title="Move right"
                        >
                          <ArrowRight size={12} />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                      <button
                        type="button"
                        disabled={isBusy || uploading}
                        onClick={() => triggerReplace(img.id)}
                        className="text-[11px] text-stone-600 hover:text-stone-900 flex items-center gap-1 disabled:opacity-40"
                      >
                        <RefreshCw size={12} /> Replace
                      </button>

                      <button
                        type="button"
                        disabled={isBusy || uploading}
                        onClick={() => handleDelete(img.id)}
                        className="text-[11px] text-rose-600 hover:text-rose-700 flex items-center gap-1 disabled:opacity-40"
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
