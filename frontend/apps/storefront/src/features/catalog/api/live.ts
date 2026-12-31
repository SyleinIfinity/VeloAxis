import { api, extractApiError } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";
import { pageSize, type Product } from "@veloaxis/domain/catalog";
import type { CatalogRepository } from "./repository";

type CatalogItem = components["schemas"]["CatalogItem"];
type CatalogDetail = components["schemas"]["CatalogDetail"];

function toProduct(dto: CatalogItem | CatalogDetail): Product {
  const detail = "images" in dto ? dto : undefined;
  const images = detail?.images ?? [];
  const fields = (values: unknown): Record<string, string> =>
    values && typeof values === "object" && !Array.isArray(values)
      ? Object.fromEntries(
          Object.entries(values)
            .filter(
              ([, value]) =>
                value != null &&
                typeof value !== "object" &&
                String(value).trim(),
            )
            .map(([name, value]) => [name, String(value)]),
        )
      : {};
  const specs = fields(detail?.specs);
  if (detail?.warranty_months != null) {
    specs["Bảo hành"] = `${detail.warranty_months} tháng`;
  }
  const shared = images.filter((i) => !i.variant_id).map((i) => i.url);
  const variants = dto.variants
    .filter(
      (v) =>
        detail ||
        !dto.matched_variant_ids ||
        dto.matched_variant_ids.includes(v.id),
    )
    .map((variant) => {
      const own = images
        .filter((i) => i.variant_id === variant.id)
        .map((i) => i.url);
      const gallery = [
        ...new Set([...own, variant.image, ...shared].filter(Boolean)),
      ];
      return {
        id: variant.id,
        sku: variant.sku,
        options: fields(variant.option_values),
        specs: fields(variant.specs),
        releases: variant.public_release_ids ?? [],
        color: variant.color ?? "",
        size: variant.size ?? "",
        price: variant.list_price,
        listPrice: variant.list_price,
        inStock: variant.in_stock,
        image: gallery[0] ?? "",
        images: gallery,
      };
    });
  return {
    productCode: dto.product_code,
    matchedIds: dto.matched_variant_ids,
    hasVoucher: dto.has_voucher,
    id: dto.id,
    slug: dto.slug,
    name: dto.name,
    kind: dto.kind,
    category: dto.category,
    categoryName: dto.category_name,
    brand: dto.brand ?? "",
    description: detail?.description ?? "",
    specs,
    variants,
    images: [
      ...new Set(
        [
          dto.primary_image,
          ...images.map((image) => image.url),
          ...variants.map((variant) => variant.image),
        ].filter(Boolean),
      ),
    ],
  };
}

export const liveCatalog: CatalogRepository = {
  async list(filter, signal) {
    const { data, error, response } = await api.GET("/api/v1/products", {
      signal,
      params: {
        query: {
          q: filter.q || undefined,
          kind:
            filter.kind === "BIKE" || filter.kind === "ACCESSORY"
              ? filter.kind
              : undefined,
          category_id: filter.category || undefined,
          brand_id: filter.brand || undefined,
          price_min: filter.min,
          price_max: filter.max,
          in_stock: filter.stock || undefined,
          has_voucher: filter.sale || undefined,
          release_id: filter.releaseId,
          color: filter.color,
          size: filter.size,
          page: filter.page,
          page_size: pageSize,
          sort:
            filter.sort === "name"
              ? "name_asc"
              : filter.sort === "price_asc" || filter.sort === "price_desc"
                ? filter.sort
                : "newest",
        },
      },
    });
    if (!data)
      throw extractApiError(error, response.status, "Không tải được sản phẩm.");
    return { ...data, items: data.items.map(toProduct) };
  },
  async detail(slug, signal) {
    const { data, error, response } = await api.GET("/api/v1/products/{slug}", {
      signal,
      params: { path: { slug } },
    });
    if (response.status === 404) return null;
    if (!data)
      throw extractApiError(error, response.status, "Không tải được sản phẩm.");
    return toProduct(data);
  },
  async variants(ids, signal) {
    const distinctIds = Array.from(new Set(ids));
    const chunks = Array.from(
      { length: Math.ceil(distinctIds.length / 100) },
      (_, index) => distinctIds.slice(index * 100, index * 100 + 100),
    );
    const listings = await Promise.all(
      chunks.map(async (variant_id) => {
        const { data, error, response } = await api.GET("/api/v1/variants", {
          signal,
          params: { query: { variant_id } },
        });
        if (!data)
          throw extractApiError(
            error,
            response.status,
            "Không tải được phiên bản sản phẩm.",
          );
        return data
          .map(toProduct)
          .flatMap((product) =>
            product.variants.map((variant) => ({ product, variant })),
          );
      }),
    );
    return listings.flat();
  },
  async categories(signal) {
    const { data } = await api.GET("/api/v1/categories", { signal });
    if (!data) throw Error("Không tải được danh mục.");
    return data;
  },
  async brands(signal) {
    const { data } = await api.GET("/api/v1/brands", { signal });
    if (!data) throw Error("Không tải được thương hiệu.");
    return data;
  },
};
