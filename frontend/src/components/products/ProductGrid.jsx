import ProductCard from "./ProductCard";
import { ProductCardSkeleton } from "../ui/Skeletons";

const GRID_CLASSES = {
  2: "grid-cols-2",
  3: "grid-cols-2 sm:grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
  compact: "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5",
};

export default function ProductGrid({
  products = [],
  loading = false,
  skeletonCount = 8,
  layout = "grid",
  columns = 4,
  emptyTitle = "No products found",
  emptySubtitle = "Try adjusting your filters or search term.",
  onResetFilters,
}) {
  const isCompact = layout === "compact";
  const gridColsClass = isCompact
    ? GRID_CLASSES.compact
    : GRID_CLASSES[columns] || GRID_CLASSES[4];

  if (loading) {
    return (
      <div className={`grid ${gridColsClass} gap-3 sm:gap-5`}>
        {Array.from({ length: skeletonCount }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (!products || products.length === 0) {
    return (
      <div className="text-center py-20 border border-stone-100 bg-stone-50/40 rounded-xs px-4">
        <p className="font-display text-2xl text-stone-500 mb-2">{emptyTitle}</p>
        <p className="text-sm text-stone-400 mb-5">{emptySubtitle}</p>
        {onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="bg-stone-900 text-white px-5 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-amber-700 transition-colors"
          >
            Reset Filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`grid ${gridColsClass} gap-3 sm:gap-5`}>
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          layout={layout}
          size={isCompact ? "compact" : "default"}
        />
      ))}
    </div>
  );
}
