import type { CatalogFilter, Product } from "../model/catalog";
import { queryProducts } from "../model/catalog";

export const isLocalCatalog =
  import.meta.env.VITE_CATALOG_MODE === "local" ||
  (import.meta.env.DEV && !import.meta.env.VITE_CATALOG_MODE);
export interface CatalogRepository {
  list: (
    filter: CatalogFilter,
    signal: AbortSignal,
  ) => Promise<ReturnType<typeof queryProducts>>;
  detail: (slug: string, signal: AbortSignal) => Promise<Product | null>;
  facets: (signal: AbortSignal) => Promise<{
    categories: { id: string; name: string; kind: string }[];
    brands: string[];
  }>;
}
async function localData(signal: AbortSignal) {
  if (!isLocalCatalog)
    throw new Error(
      "Catalog chưa được kết nối API. Liên hệ nhóm phát triển để cấu hình nguồn dữ liệu.",
    );
  const data = await import("../fixtures/products");
  signal.throwIfAborted();
  return data;
}
// Only local/test uses this adapter. Never fall back to fixtures after an API error.
export const catalogRepository: CatalogRepository = {
  list: async (filter, signal) =>
    queryProducts((await localData(signal)).products, filter),
  detail: async (slug, signal) =>
    (await localData(signal)).products.find((p) => p.slug === slug) ?? null,
  facets: async (signal) => {
    const data = await localData(signal);
    return {
      categories: data.categories,
      brands: [...new Set(data.products.map((p) => p.brand))],
    };
  },
};
