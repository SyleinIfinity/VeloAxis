import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../features/auth/AuthContext";
import { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router";
import {
  catalogRepository,
  useCategories,
  isLocalCatalog,
} from "../../features/catalog/api/repository";
import { parseFilter, type Product } from "@veloaxis/domain/catalog";
import { SearchIcon } from "../../shared/ui/icons";
import { ProductCard } from "../../shared/ui/ProductCard";
import { ErrorState, Loading } from "../../shared/ui/States";

const cardCategory = (p: Product) => {
  if (p.kind === "ACCESSORY") return "Phụ kiện";
  const name = p.categoryName ?? "";
  return name.toLocaleLowerCase("vi-VN").startsWith("xe đạp")
    ? name
    : `Xe đạp ${name.toLowerCase()}`;
};

// Mức giá ghi vào URL dưới dạng price_min/price_max (bao gồm hai đầu).
const priceRanges = [
  { label: "Mọi mức giá", min: "", max: "" },
  { label: "Dưới 1 triệu", min: "", max: "999999" },
  { label: "1 – 10 triệu", min: "1000000", max: "10000000" },
  { label: "10 – 20 triệu", min: "10000000", max: "20000000" },
  { label: "Trên 20 triệu", min: "20000001", max: "" },
];

export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const filter = parseFilter(params);
  const { user, isLoading, isError } = useAuth();
  const [expanded, expand] = useState(false);
  const data = useQuery({
    enabled: !filter.releaseId || !isLoading,
    staleTime: filter.releaseId ? 0 : 30000,
    gcTime: filter.releaseId ? 0 : 300000,
    queryKey: filter.releaseId
      ? ["release-catalog", user?.id ?? "guest", filter]
      : ["catalog", filter],
    queryFn: ({ signal }) => catalogRepository.list(filter, signal),
  });
  const groups = useCategories();
  const brands = useQuery({
    queryKey: ["catalog-brands"],
    queryFn: ({ signal }) => catalogRepository.brands(signal),
  });
  const title = filter.sale
    ? "Khuyến mãi"
    : filter.kind === "ACCESSORY"
      ? "Phụ kiện"
      : filter.kind === "BIKE"
        ? "Xe đạp"
        : "Tất cả sản phẩm";
  useEffect(() => {
    document.title = `${title} | VeloAxis`;
  }, [title]);
  // Normalize out-of-range pagination without adding a browser history entry.
  useEffect(() => {
    if (data.data && data.data.page !== filter.page) {
      const next = new URLSearchParams(params);
      next.set("page", String(data.data.page));
      setParams(next, { replace: true });
    }
  }, [data.data, filter.page, params, setParams]);
  function update(values: Record<string, string>) {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next);
  }
  const categories = (groups.data ?? []).filter(
    (c) => !filter.kind || c.kind === filter.kind,
  );
  const min = filter.min === undefined ? "" : String(filter.min);
  const max = filter.max === undefined ? "" : String(filter.max);
  const range = priceRanges.findIndex((r) => r.min === min && r.max === max);
  const filtered = Boolean(
    filter.color ||
      filter.size ||
      filter.releaseId ||
      filter.q ||
      filter.category ||
      filter.brand ||
      min ||
      max ||
      filter.sale ||
      filter.stock,
  );
  const reset = () => setParams(filter.kind ? { kind: filter.kind } : {});
  const variants = data.data?.items.flatMap((p) => p.variants) ?? [];
  const chips: [string, string | undefined][] = [
    ["q", filter.q],
    [
      "brand_id",
      brands.data?.find((b) => b.id === filter.brand)?.name ?? filter.brand,
    ],
    [
      "category_id",
      categories.find((c) => c.id === filter.category)?.name ?? filter.category,
    ],
    ["price_min", min && "Từ " + min + " ₫"],
    ["price_max", max && "Đến " + max + " ₫"],
    ["color", filter.color],
    ["size", filter.size && "Cỡ " + filter.size],
    ["release_id", filter.releaseId && "Đợt ưu đãi"],
    ["in_stock", filter.stock ? "Còn hàng" : ""],
    [isLocalCatalog ? "sale_only" : "has_voucher", filter.sale ? "Ưu đãi" : ""],
  ];
  const allLabel =
    filter.kind === "BIKE"
      ? "Tất cả xe đạp"
      : filter.kind === "ACCESSORY"
        ? "Phụ kiện"
        : "Tất cả danh mục";

  return (
    <div className="container catalog-page">
      <h1>{title}</h1>
      <div className="catalog-tools">
        {" "}
        <h2 aria-live="polite">
          {data.data ? `${data.data.total} sản phẩm` : "Sản phẩm"}
        </h2>
        <button
          className="button subtle"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          Lọc
        </button>{" "}
        <select
          aria-label="Sắp xếp"
          value={filter.sort}
          onChange={(e) => update({ sort: e.target.value })}
        >
          <option value="featured">Nổi bật</option>
          <option value="price_asc">Giá tăng dần</option>
          <option value="price_desc">Giá giảm dần</option>
          <option value="name">Tên A–Z</option>
        </select>
      </div>
      <div className="filter-chips">
        {chips.map(([key, label]) =>
          label ? (
            <button key={key} onClick={() => update({ [key]: "" })}>
              Gỡ {label} ×
            </button>
          ) : null,
        )}
      </div>
      {groups.isError && (
        <ErrorState
          title="Chưa tải được danh mục"
          retry={() => void groups.refetch()}
        />
      )}
      {brands.isError && !data.isError && (
        <ErrorState
          title="Chưa tải được thương hiệu"
          retry={() => void brands.refetch()}
        />
      )}
      <div
        className={"filter-bar" + (expanded ? " expanded" : "")}
        role="group"
        aria-label="Bộ lọc sản phẩm"
      >
        <form
          className="catalog-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            update({
              q: String(new FormData(e.currentTarget).get("q") ?? "").trim(),
            });
          }}
        >
          <input
            key={filter.q}
            name="q"
            type="search"
            aria-label="Từ khóa"
            defaultValue={filter.q}
            placeholder="Tên sản phẩm"
          />
          <button aria-label="Tìm theo từ khóa">
            <SearchIcon />
          </button>
        </form>
        <select
          aria-label="Danh mục"
          value={filter.category}
          onChange={(e) => update({ category_id: e.target.value })}
        >
          <option value="">{allLabel}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Thương hiệu"
          value={filter.brand}
          onChange={(e) => update({ brand_id: e.target.value })}
        >
          <option value="">Mọi thương hiệu</option>
          {brands.data?.map((brand) => (
            <option key={brand.id} value={brand.id}>
              {brand.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Mức giá"
          value={range < 0 ? "custom" : String(range)}
          onChange={(e) => {
            const next = priceRanges[Number(e.target.value)];
            update({ price_min: next.min, price_max: next.max });
          }}
        >
          {range < 0 && <option value="custom">Mức giá tùy chọn</option>}
          {priceRanges.map((r, i) => (
            <option key={r.label} value={i}>
              {r.label}
            </option>
          ))}
        </select>
        {(["color", "size"] as const).map((key) => (
          <label key={key}>
            {key === "color" ? "Màu" : "Cỡ"}
            <input
              key={filter[key]}
              list={"options-" + key}
              defaultValue={filter[key] ?? ""}
              onChange={(e) => {
                if (variants.some((v) => v[key] === e.target.value))
                  update({ [key]: e.target.value });
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter")
                  update({ [key]: e.currentTarget.value.trim() });
              }}
              onBlur={(e) => {
                if (e.target.value !== (filter[key] ?? ""))
                  update({ [key]: e.target.value.trim() });
              }}
            />
            <datalist id={"options-" + key}>
              {[...new Set(variants.map((v) => v[key]).filter(Boolean))].map(
                (value) => (
                  <option key={value} value={value} />
                ),
              )}
            </datalist>
          </label>
        ))}
      </div>
      <div className="filter-toggles">
        <label>
          <input
            type="checkbox"
            checked={filter.sale}
            onChange={(e) =>
              update({
                sale_only: isLocalCatalog && e.target.checked ? "true" : "",
                has_voucher: !isLocalCatalog && e.target.checked ? "true" : "",
              })
            }
          />
          {isLocalCatalog ? "Đang giảm giá" : "Có voucher"}
        </label>
        <label>
          <input
            type="checkbox"
            checked={filter.stock}
            onChange={(e) =>
              update({ in_stock: e.target.checked ? "true" : "" })
            }
          />
          Còn hàng
        </label>
        {filter.kind && (
          <button className="clear-filters" onClick={() => setParams({})}>
            Xem tất cả
          </button>
        )}
        {filtered && (
          <button type="button" className="clear-filters" onClick={reset}>
            Xóa bộ lọc
          </button>
        )}
      </div>
      {filter.releaseId && isError ? null : data.isPending ? (
        <Loading />
      ) : data.isError ? (
        <ErrorState
          retry={() => {
            void data.refetch();
          }}
        />
      ) : data.data.total === 0 ? (
        <div className="state-panel">
          <span className="state-symbol" aria-hidden="true">
            ⌕
          </span>
          <h2>Chưa có sản phẩm phù hợp</h2>
          <p>
            {filter.releaseId
              ? "Đợt ưu đãi đã kết thúc hoặc không có sản phẩm khớp."
              : "Thử thay đổi từ khóa hoặc bỏ bớt bộ lọc."}
          </p>
          <button className="button primary" onClick={() => setParams({})}>
            Xem tất cả sản phẩm
          </button>
        </div>
      ) : (
        <>
          {data.isFetching && <p role="status">Đang cập nhật sản phẩm…</p>}
          <div className="product-grid" inert={data.isFetching}>
            {data.data.items.map((p, index) => (
              <ProductCard
                key={p.id}
                priority={index === 0}
                product={p}
                from={location.pathname + location.search}
                categoryName={cardCategory(p)}
              />
            ))}
          </div>
          {data.data.pages > 1 && (
            <nav className="pagination" aria-label="Phân trang">
              <button
                aria-label="Trang trước"
                disabled={data.data.page === 1}
                onClick={() => update({ page: String(data.data.page - 1) })}
              >
                ←
              </button>
              {Array.from({ length: data.data.pages }, (_, i) => (
                <button
                  key={i}
                  aria-current={data.data.page === i + 1 ? "page" : undefined}
                  onClick={() => update({ page: String(i + 1) })}
                >
                  {i + 1}
                </button>
              ))}
              <button
                aria-label="Trang sau"
                disabled={data.data.page === data.data.pages}
                onClick={() => update({ page: String(data.data.page + 1) })}
              >
                →
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
