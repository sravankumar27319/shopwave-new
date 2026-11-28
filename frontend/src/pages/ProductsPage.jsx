import { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  SlidersHorizontal,
  X,
  ChevronDown,
  Search,
  LayoutGrid,
  Grid3X3,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import ProductGrid from "../components/products/ProductGrid";
import {
  useProductsQuery,
  useCategoriesQuery,
  useDebouncedValue,
} from "../hooks/useProductQueries";

const PAGE_SIZE = 12;

const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "popularity", label: "Most Popular" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "rating", label: "Top Rated" },
];

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filterOpen, setFilterOpen] = useState(false);
  const [layout, setLayout] = useState("grid");

  // URL-backed state
  const categoryParam = searchParams.get("category") || "all";
  const searchParam = searchParams.get("search") || "";
  const sortParam = searchParams.get("sort") || "newest";
  const pageParam = Math.max(1, Number(searchParams.get("page")) || 1);
  const minPriceParam = searchParams.get("minPrice") || "";
  const maxPriceParam = searchParams.get("maxPrice") || "";
  const minRatingParam = Number(searchParams.get("minRating")) || 0;
  const inStockParam = searchParams.get("inStock") === "true";

  // Local controlled inputs (debounced into URL)
  const [searchInput, setSearchInput] = useState(searchParam);
  const debouncedSearch = useDebouncedValue(searchInput, 350);

  const [priceInputs, setPriceInputs] = useState({
    min: minPriceParam,
    max: maxPriceParam,
  });
  const debouncedPrice = useDebouncedValue(priceInputs, 400);

  // Sync external URL search changes (e.g. from Navbar search) into input
  useEffect(() => {
    setSearchInput(searchParam);
  }, [searchParam]);

  // Sync debounced search into URL
  useEffect(() => {
    const trimmed = debouncedSearch.trim();
    if (trimmed === searchParam) return;
    const next = new URLSearchParams(searchParams);
    if (trimmed) {
      next.set("search", trimmed);
    } else {
      next.delete("search");
    }
    next.set("page", "1");
    setSearchParams(next, { replace: true });
  }, [debouncedSearch, searchParam, searchParams, setSearchParams]);

  // Sync debounced price into URL
  useEffect(() => {
    if (debouncedPrice.min === minPriceParam && debouncedPrice.max === maxPriceParam) {
      return;
    }
    const next = new URLSearchParams(searchParams);
    if (debouncedPrice.min !== "" && Number(debouncedPrice.min) >= 0) {
      next.set("minPrice", debouncedPrice.min);
    } else {
      next.delete("minPrice");
    }
    if (debouncedPrice.max !== "" && Number(debouncedPrice.max) >= 0) {
      next.set("maxPrice", debouncedPrice.max);
    } else {
      next.delete("maxPrice");
    }
    next.set("page", "1");
    setSearchParams(next, { replace: true });
  }, [debouncedPrice, minPriceParam, maxPriceParam, searchParams, setSearchParams]);

  // Queries
  const { data: rawCategories = [] } = useCategoriesQuery();
  const categoriesList = useMemo(
    () => [
      { id: "all", slug: "all", name: "All" },
      ...rawCategories.filter(
        (c) =>
          ["women", "men", "kids", "accessories", "footwear"].includes(c.slug) ||
          c.productCount > 0
      ),
    ],
    [rawCategories]
  );

  const queryFilters = useMemo(
    () => ({
      page: pageParam,
      limit: PAGE_SIZE,
      category: categoryParam !== "all" ? categoryParam : undefined,
      search: searchParam || undefined,
      minPrice: minPriceParam !== "" ? Number(minPriceParam) : undefined,
      maxPrice: maxPriceParam !== "" ? Number(maxPriceParam) : undefined,
      minRating: minRatingParam > 0 ? minRatingParam : undefined,
      inStock: inStockParam ? "true" : undefined,
      sort: sortParam,
    }),
    [
      pageParam,
      categoryParam,
      searchParam,
      minPriceParam,
      maxPriceParam,
      minRatingParam,
      inStockParam,
      sortParam,
    ]
  );

  const { data, isLoading, isFetching } = useProductsQuery(queryFilters);
  const products = data?.products || [];
  const pagination = data?.pagination || {
    total: 0,
    page: pageParam,
    limit: PAGE_SIZE,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  };

  const updateParam = useCallback(
    (updates, resetPage = true) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, val] of Object.entries(updates)) {
        if (val === undefined || val === null || val === "" || val === false) {
          next.delete(key);
        } else {
          next.set(key, String(val));
        }
      }
      if (resetPage) next.set("page", "1");
      setSearchParams(next);
    },
    [searchParams, setSearchParams]
  );

  const handleResetFilters = useCallback(() => {
    setSearchInput("");
    setPriceInputs({ min: "", max: "" });
    setSearchParams({});
  }, [setSearchParams]);

  const activeFilterCount =
    (categoryParam !== "all" ? 1 : 0) +
    (searchParam ? 1 : 0) +
    (minPriceParam !== "" || maxPriceParam !== "" ? 1 : 0) +
    (minRatingParam > 0 ? 1 : 0) +
    (inStockParam ? 1 : 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Page header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl text-stone-900 capitalize">
            {searchParam
              ? `Results for "${searchParam}"`
              : categoryParam === "all"
              ? "All Products"
              : categoryParam}
          </h1>
          <p className="text-sm text-stone-400 mt-1">
            {pagination.total} {pagination.total === 1 ? "item" : "items"}
            {isFetching && !isLoading ? " · Updating..." : ""}
          </p>
        </div>

        {/* Inline debounced search */}
        <div className="relative w-full md:w-72">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search products..."
            aria-label="Search products"
            className="w-full border border-stone-200 pl-9 pr-8 py-2 text-sm bg-white focus:outline-none focus:border-stone-400 rounded-xs"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6 scrollbar-hide">
        {categoriesList.map((cat) => {
          const catId = cat.slug || cat.id;
          const isActive = categoryParam === catId;
          return (
            <button
              key={cat.id || cat.slug}
              type="button"
              onClick={() =>
                updateParam({ category: catId === "all" ? undefined : catId })
              }
              className={`flex-none px-4 py-2 text-sm font-body tracking-wide border transition-colors whitespace-nowrap ${
                isActive
                  ? "bg-stone-900 text-white border-stone-900"
                  : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
              }`}
            >
              {cat.name}
            </button>
          );
        })}
      </div>

      <div className="flex gap-8">
        {/* Sidebar filters — desktop */}
        <aside className="hidden lg:block w-60 flex-none">
          <FilterPanel
            priceInputs={priceInputs}
            onPriceChange={setPriceInputs}
            selectedRating={minRatingParam}
            onRatingChange={(r) => updateParam({ minRating: r || undefined })}
            inStockOnly={inStockParam}
            onInStockChange={(val) => updateParam({ inStock: val ? "true" : undefined })}
            onReset={activeFilterCount > 0 ? handleResetFilters : undefined}
          />
        </aside>

        {/* Products grid + toolbar */}
        <div className="flex-1 min-w-0">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <button
              type="button"
              className="lg:hidden flex items-center gap-2 text-sm text-stone-700 border border-stone-200 px-3 py-2 bg-white"
              onClick={() => setFilterOpen(true)}
            >
              <SlidersHorizontal size={14} />
              Filters
              {activeFilterCount > 0 && (
                <span className="bg-stone-900 text-white text-[10px] rounded-full px-1.5 py-0.5 leading-none">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <div className="flex items-center gap-3 ml-auto">
              {/* Layout toggle */}
              <div className="hidden sm:flex items-center border border-stone-200 bg-white">
                <button
                  type="button"
                  onClick={() => setLayout("grid")}
                  className={`p-2 ${
                    layout === "grid"
                      ? "bg-stone-900 text-white"
                      : "text-stone-500 hover:text-stone-900"
                  }`}
                  aria-label="Standard grid"
                  title="Standard grid"
                >
                  <LayoutGrid size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setLayout("compact")}
                  className={`p-2 ${
                    layout === "compact"
                      ? "bg-stone-900 text-white"
                      : "text-stone-500 hover:text-stone-900"
                  }`}
                  aria-label="Compact grid"
                  title="Compact grid"
                >
                  <Grid3X3 size={15} />
                </button>
              </div>

              {/* Sort select */}
              <div className="flex items-center gap-2">
                <span className="text-sm text-stone-400 hidden sm:block">Sort by</span>
                <div className="relative">
                  <select
                    value={sortParam}
                    onChange={(e) => updateParam({ sort: e.target.value })}
                    aria-label="Sort products"
                    className="text-sm border border-stone-200 px-3 py-2 pr-8 appearance-none bg-white focus:outline-none focus:border-stone-400 cursor-pointer"
                  >
                    {SORT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={12}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none"
                  />
                </div>
              </div>
            </div>
          </div>

          <ProductGrid
            products={products}
            loading={isLoading}
            skeletonCount={PAGE_SIZE}
            layout={layout}
            columns={3}
            onResetFilters={activeFilterCount > 0 ? handleResetFilters : undefined}
          />

          {/* Server-side Pagination */}
          {!isLoading && pagination.totalPages > 1 && (
            <PaginationBar
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              pageSize={pagination.pageSize || PAGE_SIZE}
              hasPrevPage={pagination.hasPrevPage}
              hasNextPage={pagination.hasNextPage}
              onPageChange={(nextPage) => {
                updateParam({ page: nextPage }, false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}
        </div>
      </div>

      {/* Mobile filter drawer */}
      {filterOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-stone-900/40"
            onClick={() => setFilterOpen(false)}
          />
          <div className="absolute right-0 top-0 bottom-0 w-72 max-w-[85vw] bg-white p-6 overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-display text-xl">Filters</h3>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                aria-label="Close filters"
              >
                <X size={20} />
              </button>
            </div>
            <FilterPanel
              priceInputs={priceInputs}
              onPriceChange={setPriceInputs}
              selectedRating={minRatingParam}
              onRatingChange={(r) => updateParam({ minRating: r || undefined })}
              inStockOnly={inStockParam}
              onInStockChange={(val) => updateParam({ inStock: val ? "true" : undefined })}
              onReset={activeFilterCount > 0 ? handleResetFilters : undefined}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function FilterPanel({
  priceInputs,
  onPriceChange,
  selectedRating,
  onRatingChange,
  inStockOnly,
  onInStockChange,
  onReset,
}) {
  return (
    <div className="space-y-6">
      {/* Price range */}
      <div>
        <h4 className="text-xs font-semibold text-stone-500 uppercase tracking-widest mb-3">
          Price Range (₹)
        </h4>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            placeholder="Min"
            value={priceInputs.min}
            onChange={(e) => onPriceChange({ ...priceInputs, min: e.target.value })}
            className="w-full border border-stone-200 px-2.5 py-1.5 text-xs focus:outline-none focus:border-stone-400"
          />
          <input
            type="number"
            min={0}
            placeholder="Max"
            value={priceInputs.max}
            onChange={(e) => onPriceChange({ ...priceInputs, max: e.target.value })}
            className="w-full border border-stone-200 px-2.5 py-1.5 text-xs focus:outline-none focus:border-stone-400"
          />
        </div>
      </div>

      {/* Availability */}
      <div>
        <h4 className="text-xs font-semibold text-stone-500 uppercase tracking-widest mb-3">
          Availability
        </h4>
        <label className="flex items-center gap-2 py-1 cursor-pointer text-sm text-stone-700">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => onInStockChange(e.target.checked)}
            className="accent-amber-600 cursor-pointer"
          />
          In Stock Only
        </label>
      </div>

      {/* Rating */}
      <div>
        <h4 className="text-xs font-semibold text-stone-500 uppercase tracking-widest mb-3">
          Rating
        </h4>
        {[4, 3, 2].map((r) => (
          <label
            key={r}
            className="flex items-center gap-2 py-1 cursor-pointer text-sm text-stone-600"
          >
            <input
              type="checkbox"
              checked={selectedRating === r}
              onChange={() => onRatingChange(selectedRating === r ? 0 : r)}
              className="accent-amber-600 cursor-pointer"
            />
            {"★".repeat(r)}
            {"☆".repeat(5 - r)} &amp; above
          </label>
        ))}
      </div>

      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="w-full border border-stone-300 text-stone-700 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-stone-50 transition-colors"
        >
          Clear All Filters
        </button>
      )}
    </div>
  );
}

function PaginationBar({
  page,
  totalPages,
  total,
  pageSize,
  hasPrevPage,
  hasNextPage,
  onPageChange,
}) {
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  const pageNumbers = [];
  const windowStart = Math.max(1, page - 2);
  const windowEnd = Math.min(totalPages, page + 2);
  for (let p = windowStart; p <= windowEnd; p++) {
    pageNumbers.push(p);
  }

  return (
    <div className="mt-10 pt-6 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-4">
      <p className="text-xs text-stone-500">
        Showing <span className="font-semibold text-stone-800">{start}–{end}</span> of{" "}
        <span className="font-semibold text-stone-800">{total}</span> products
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={!hasPrevPage}
          onClick={() => onPageChange(page - 1)}
          className="px-3 py-1.5 border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
        >
          <ChevronLeft size={14} /> Prev
        </button>

        {pageNumbers.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            className={`w-8 h-8 text-xs font-semibold border transition-colors ${
              p === page
                ? "bg-stone-900 text-white border-stone-900"
                : "bg-white text-stone-700 border-stone-200 hover:border-stone-400"
            }`}
          >
            {p}
          </button>
        ))}

        <button
          type="button"
          disabled={!hasNextPage}
          onClick={() => onPageChange(page + 1)}
          className="px-3 py-1.5 border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
        >
          Next <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}
