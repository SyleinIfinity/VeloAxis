import { api, extractApiError } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";
import { pageSize, type Product } from "@veloaxis/domain/catalog";
import type { CatalogRepository } from "./repository";

type CatalogItem = components["schemas"]["CatalogItem"];
type CatalogDetail = components["schemas"]["CatalogDetail"];

function toProduct(dto: CatalogItem | CatalogDetail): Product {
  const detail = "images" in dto ? dto : undefined;
  const images = detail?.images ?? [];
  const specs = Object.fromEntries(
    Object.entries(detail?.specs ?? {}).map(([key, value]) => [
      key,
      String(value),
    ]),
  );
  if (detail?.warranty_months != null) {
    specs["Bảo hành"] = `${detail.warranty_months} tháng`;
  }
  const variants = dto.variants.map((variant) => {
    const optVals =
      variant.option_values &&
      typeof variant.option_values === "object" &&
      !Array.isArray(variant.option_values)
        ? Object.values(variant.option_values)
            .filter((v) => v !== null && v !== undefined && String(v).trim())
            .map((v) => String(v))
            .join(" · ")
        : "";
    return {
      id: variant.id,
      color: variant.color,
      size: variant.size || optVals,
      price: variant.list_price,
      listPrice: variant.list_price,
      inStock: variant.in_stock,
      image: variant.image,
      images: [
        ...new Set(
          [
            variant.image,
            ...images
              .filter(
                (image) => !image.variant_id || image.variant_id === variant.id,
              )
              .map((image) => image.url),
          ].filter(Boolean),
        ),
      ],
    };
  });
  return {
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
  async facets(signal) {
    const [categories, brands] = await Promise.all([
      api.GET("/api/v1/categories", { signal }),
      api.GET("/api/v1/brands", { signal }),
    ]);
    if (!categories.data || !brands.data)
      throw new Error("Không tải được danh mục hoặc thương hiệu.");
    return { categories: categories.data, brands: brands.data };
  },
};
