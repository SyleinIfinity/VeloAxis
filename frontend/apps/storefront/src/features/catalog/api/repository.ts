import { useQuery } from "@tanstack/react-query";
import { liveCatalog } from "./live";
import type { CatalogFilter, Product } from "@veloaxis/domain/catalog";
import { parseFilter, queryProducts } from "@veloaxis/domain/catalog";

export const isLocalCatalog = import.meta.env.VITE_CATALOG_MODE === "fixture";
export interface CatalogRepository {
  list: (
    filter: CatalogFilter,
    signal: AbortSignal,
  ) => Promise<ReturnType<typeof queryProducts>>;
  detail: (slug: string, signal: AbortSignal) => Promise<Product | null>;
  variants: (
    ids: string[],
    signal: AbortSignal,
  ) => Promise<{ product: Product; variant: Product["variants"][number] }[]>;
  categories: (
    signal: AbortSignal,
  ) => Promise<{ id: string; name: string; kind: string; image?: string }[]>;
  brands: (signal: AbortSignal) => Promise<{ id: string; name: string }[]>;
}
async function localData(signal: AbortSignal) {
  const data = await import("@veloaxis/domain/products");
  signal.throwIfAborted();
  return {
    ...data,
    products: data.products.map((product) => ({
      ...product,
      categoryName: data.categories.find(
        (category) => category.id === product.category,
      )?.name,
    })),
  };
}
// Only local/test uses this adapter. Never fall back to fixtures after an API error.
const fixtureCatalog: CatalogRepository = {
  list: async (filter, signal) =>
    queryProducts((await localData(signal)).products, filter),
  detail: async (slug, signal) =>
    (await localData(signal)).products.find((p) => p.slug === slug) ?? null,
  variants: async (ids, signal) =>
    (await localData(signal)).products.flatMap((product) =>
      product.variants
        .filter((variant) => ids.includes(variant.id))
        .map((variant) => ({ product, variant })),
    ),
  categories: async () =>
    (await import("@veloaxis/domain/categories")).categories,
  brands: async (signal) =>
    [...new Set((await localData(signal)).products.map((p) => p.brand))].map(
      (name) => ({ id: name, name }),
    ),
};

export const catalogRepository = isLocalCatalog ? fixtureCatalog : liveCatalog;

export function useCategories() {
  return useQuery({
    queryKey: ["public-categories"],
    queryFn: ({ signal }) => catalogRepository.categories(signal),
  });
}
export async function getFeatured(signal: AbortSignal) {
  const filter = parseFilter(
    new URLSearchParams(isLocalCatalog ? "sale_only=true" : ""),
  );
  return (await catalogRepository.list(filter, signal)).items.slice(0, 3);
}
