import { memo, useState } from "react";
import { Link } from "react-router-dom";
import { Heart, ShoppingBag, Star } from "lucide-react";
import { useCart, useWishlist } from "../../context/ShopContext";

const FALLBACK_PRODUCT_IMAGE =
  "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=500&q=80";

/**
 * Generates an optimized Cloudinary thumbnail URL when the source is a Cloudinary URL.
 */
function toCardThumbnailUrl(url, width = 500) {
  if (!url) return FALLBACK_PRODUCT_IMAGE;
  if (url.includes("res.cloudinary.com") && url.includes("/upload/")) {
    // Avoid duplicating transformation if already present
    if (!url.includes("/upload/f_auto") && !url.includes("/upload/c_")) {
      return url.replace("/upload/", `/upload/f_auto,q_auto,w_${width},c_limit/`);
    }
  }
  return url;
}

function ProductCard({ product, layout = "grid", size = "default" }) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const { cart, dispatch: cartDispatch } = useCart();
  const { wishlist, dispatch: wishDispatch } = useWishlist();

  const isWished = wishlist.some((i) => i.id === product.id);
  const inCart = cart.some((i) => i.id === product.id);
  const isOutOfStock = product.inStock === false || product.stock <= 0;
  const isLowStock = !isOutOfStock && product.stock > 0 && product.stock <= 5;

  const discount =
    typeof product.discount === "number"
      ? product.discount
      : product.originalPrice && product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0;

  const categoryName =
    typeof product.category === "object" ? product.category?.name : product.category;
  const reviewCount =
    product.reviewCount ??
    (Array.isArray(product.reviews) ? product.reviews.length : product.reviews) ??
    0;

  const rawImage = product.image || product.images?.[0];
  const imgSrc = imgError
    ? FALLBACK_PRODUCT_IMAGE
    : toCardThumbnailUrl(rawImage, size === "compact" ? 360 : 500);

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;
    cartDispatch({
      type: "ADD",
      item: {
        ...product,
        size: (product.sizes && product.sizes[0]) || "Standard",
        color: (product.colors && product.colors[0]) || "Default",
      },
    });
  };

  const handleWishlist = (e) => {
    e.preventDefault();
    e.stopPropagation();
    wishDispatch({ type: "TOGGLE", item: product });
  };

  const isCompact = layout === "compact" || size === "compact";

  return (
    <Link
      to={`/products/${product.slug || product.id}`}
      className="group block focus:outline-none"
    >
      <div
        className={`relative overflow-hidden bg-stone-50 ${
          isCompact ? "aspect-square" : "aspect-[3/4]"
        }`}
      >
        {!imgLoaded && <div className="skeleton absolute inset-0" />}

        <img
          src={imgSrc}
          alt={product.name}
          loading="lazy"
          decoding="async"
          width={isCompact ? 360 : 500}
          height={isCompact ? 360 : 667}
          onLoad={() => setImgLoaded(true)}
          onError={() => {
            setImgError(true);
            setImgLoaded(true);
          }}
          className={`w-full h-full object-cover transition-all duration-500 ${
            imgLoaded ? "opacity-100" : "opacity-0"
          } ${isOutOfStock ? "grayscale opacity-75" : "group-hover:scale-105"}`}
        />

        {/* Top-left badge / stock badge */}
        <div className="absolute top-2 left-2 flex flex-col gap-1">
          {product.badge && (
            <span className="bg-stone-900 text-white text-[11px] px-2 py-0.5 font-body tracking-wide">
              {product.badge}
            </span>
          )}
          {isOutOfStock && (
            <span className="bg-rose-600 text-white text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5">
              Out of Stock
            </span>
          )}
          {isLowStock && (
            <span className="bg-amber-100 text-amber-900 text-[10px] font-semibold px-2 py-0.5">
              Only {product.stock} left
            </span>
          )}
        </div>

        {/* Discount */}
        {discount > 0 && (
          <span className="absolute top-2 right-2 bg-amber-600 text-white text-[11px] px-2 py-0.5 font-body font-semibold">
            -{discount}%
          </span>
        )}

        {/* Actions: always accessible on mobile touch; hover reveal on desktop */}
        <div
          className="absolute bottom-0 left-0 right-0 flex gap-1.5 p-2 sm:p-3 transition-all duration-300 opacity-100 translate-y-0 lg:opacity-0 lg:translate-y-4 lg:group-hover:opacity-100 lg:group-hover:translate-y-0"
        >
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleAddToCart}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-[11px] sm:text-xs font-semibold tracking-wide transition-colors shadow-xs ${
              isOutOfStock
                ? "bg-stone-200 text-stone-500 cursor-not-allowed"
                : inCart
                ? "bg-stone-700 text-white"
                : "bg-white/95 text-stone-900 hover:bg-stone-900 hover:text-white"
            }`}
          >
            <ShoppingBag size={13} />
            {isOutOfStock ? "Sold Out" : inCart ? "In Bag" : "Quick Add"}
          </button>

          <button
            type="button"
            onClick={handleWishlist}
            className={`p-2 transition-colors shadow-xs ${
              isWished
                ? "bg-rose-500 text-white"
                : "bg-white/95 text-stone-900 hover:bg-rose-500 hover:text-white"
            }`}
            aria-label={isWished ? "Remove from wishlist" : "Add to wishlist"}
          >
            <Heart size={14} fill={isWished ? "currentColor" : "none"} />
          </button>
        </div>
      </div>

      <div className={isCompact ? "pt-2 space-y-0.5" : "pt-3 space-y-1"}>
        {categoryName && (
          <p className="text-[11px] text-stone-400 uppercase tracking-widest font-body truncate">
            {categoryName}
          </p>
        )}
        <h3
          className={`font-display text-stone-900 leading-tight truncate ${
            isCompact ? "text-sm" : "text-base"
          }`}
        >
          {product.name}
        </h3>
        <div className="flex items-center gap-1">
          <Star size={11} className="text-amber-500 fill-amber-500" />
          <span className="text-xs text-stone-500">
            {product.rating || 5} ({reviewCount})
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-stone-900">
            ₹{Number(product.price || 0).toLocaleString()}
          </span>
          {product.originalPrice && product.originalPrice > product.price && (
            <span className="text-xs text-stone-400 line-through">
              ₹{Number(product.originalPrice).toLocaleString()}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

export default memo(ProductCard);
