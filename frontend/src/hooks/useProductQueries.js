import { useState, useEffect } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import * as shopApi from "../api/shopApi";

export const productKeys = {
  all: ["products"],
  lists: () => [...productKeys.all, "list"],
  list: (filters) => [...productKeys.lists(), filters],
  details: () => [...productKeys.all, "detail"],
  detail: (idOrSlug) => [...productKeys.details(), idOrSlug],
  categories: ["categories"],
};

export function useDebouncedValue(value, delayMs = 350) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

export function useProductsQuery(filters = {}, options = {}) {
  return useQuery({
    queryKey: productKeys.list(filters),
    queryFn: async () => {
      const res = await shopApi.getProducts(filters);
      return (
        res?.data || {
          products: [],
          pagination: {
            total: 0,
            page: 1,
            limit: filters.limit || 12,
            pageSize: filters.limit || 12,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
        }
      );
    },
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function useCategoriesQuery(options = {}) {
  return useQuery({
    queryKey: productKeys.categories,
    queryFn: async () => {
      const res = await shopApi.getCategories();
      return res?.data || [];
    },
    staleTime: 5 * 60 * 1000,
    ...options,
  });
}

export function useProductDetailQuery(idOrSlug, options = {}) {
  return useQuery({
    queryKey: productKeys.detail(idOrSlug),
    queryFn: async () => {
      const res = await shopApi.getProductById(idOrSlug);
      return res?.data || null;
    },
    enabled: Boolean(idOrSlug),
    ...options,
  });
}
