import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation, useSearchParams } from "react-router";
import { catalogRepository } from "../../features/catalog/api/repository";
import { parseFilter } from "../../features/catalog/model/catalog";
import { ProductCard } from "../../shared/ui/ProductCard";
import { ErrorState, Loading } from "../../shared/ui/States";

export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const filter = parseFilter(params);
  const [priceError, setPriceError] = useState("");
  const drawer = useRef<HTMLDialogElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const data = useQuery({
    queryKey: ["catalog", filter],
    queryFn: ({ signal }) => catalogRepository.list(filter, signal),
  });
  const facets = useQuery({
    queryKey: ["catalog-facets"],
    queryFn: ({ signal }) => catalogRepository.facets(signal),
  });
  useEffect(() => {
    document.title = "Khám phá sản phẩm | VeloAxis";
  }, []);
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
  function priceSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const min = String(form.get("min")),
      max = String(form.get("max"));
    if (
      (min && (!/^\d+$/.test(min) || !Number.isSafeInteger(Number(min)))) ||
      (max && (!/^\d+$/.test(max) || !Number.isSafeInteger(Number(max)))) ||
      (min && max && Number(min) > Number(max))
    ) {
      setPriceError("Nhập khoảng giá nguyên không âm, từ nhỏ đến lớn.");
      return;
    }
    setPriceError("");
    update({ price_min: min, price_max: max });
  }
  const title =
    filter.kind === "ACCESSORY"
      ? "Phụ kiện"
      : filter.kind === "BIKE"
        ? "Xe đạp"
        : filter.sale
          ? "Sản phẩm giảm giá"
          : "Sản phẩm";
  const applied = [
    ["q", filter.q ? `Từ khóa: ${filter.q}` : ""],
    [
      "kind",
      filter.kind ? (filter.kind === "BIKE" ? "Xe đạp" : "Phụ kiện") : "",
    ],
    [
      "category_id",
      filter.category
        ? (facets.data?.categories.find((c) => c.id === filter.category)
            ?.name ?? filter.category)
        : "",
    ],
    ["brand_id", filter.brand],
    [
      "price_min",
      filter.min !== undefined
        ? `Từ ${filter.min.toLocaleString("vi-VN")} ₫`
        : "",
    ],
    [
      "price_max",
      filter.max !== undefined
        ? `Đến ${filter.max.toLocaleString("vi-VN")} ₫`
        : "",
    ],
    ["in_stock", filter.stock ? "Còn hàng" : ""],
    ["sale_only", filter.sale ? "Đang giảm giá" : ""],
  ].filter(([, label]) => label);
  const filterControls = (
    <>
      <div className="filter-heading">
        <button
          className="text-button"
          onClick={() => {
            setParams({});
            setPriceError("");
          }}
        >
          Xóa tất cả
        </button>
      </div>
      <label className="field">
        Loại sản phẩm
        <select
          value={filter.kind}
          onChange={(e) => update({ kind: e.target.value, category_id: "" })}
        >
          <option value="">Tất cả sản phẩm</option>
          <option value="BIKE">Xe đạp</option>
          <option value="ACCESSORY">Phụ kiện</option>
        </select>
      </label>
      <fieldset>
        <legend>Danh mục</legend>
        {facets.data?.categories
          .filter((c) => !filter.kind || c.kind === filter.kind)
          .map((c) => (
            <label className="check" key={c.id}>
              <input
                type="radio"
                name="category"
                checked={filter.category === c.id}
                onChange={() => update({ category_id: c.id })}
              />
              {c.name}
            </label>
          ))}
        <button
          className="text-button"
          onClick={() => update({ category_id: "" })}
        >
          Tất cả danh mục
        </button>
      </fieldset>
      <label className="field">
        Thương hiệu
        <select
          aria-label="Thương hiệu"
          value={filter.brand}
          onChange={(e) => update({ brand_id: e.target.value })}
        >
          <option value="">Tất cả thương hiệu</option>
          {facets.data?.brands.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
      </label>
      <form onSubmit={priceSubmit} key={`${filter.min}-${filter.max}`}>
        <fieldset>
          <legend>Khoảng giá (₫)</legend>
          <div className="price-inputs">
            <input
              name="min"
              type="number"
              min="0"
              step="1"
              aria-label="Giá từ"
              placeholder="Từ"
              defaultValue={filter.min ?? ""}
            />
            <span>–</span>
            <input
              name="max"
              type="number"
              min="0"
              step="1"
              aria-label="Giá đến"
              placeholder="Đến"
              defaultValue={filter.max ?? ""}
            />
          </div>
          {priceError && (
            <p className="field-error" role="alert">
              {priceError}
            </p>
          )}
          <button className="button subtle apply-price">Áp dụng giá</button>
        </fieldset>
      </form>
      <fieldset>
        <legend>Tình trạng</legend>
        <label className="check">
          <input
            type="checkbox"
            checked={filter.stock}
            onChange={(e) =>
              update({ in_stock: e.target.checked ? "true" : "" })
            }
          />
          Còn hàng
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={filter.sale}
            onChange={(e) =>
              update({ sale_only: e.target.checked ? "true" : "" })
            }
          />
          Đang giảm giá
        </label>
      </fieldset>
    </>
  );
  return (
    <>
      <section className="catalog-hero">
        <div className="container hero-inner">
          <div>
            <h1>{title}</h1>
            <p>
              {filter.kind === "ACCESSORY"
                ? "Mũ bảo hiểm và trang bị đạp xe."
                : "Đường trường, địa hình và đi phố."}
            </p>
          </div>
          <img
            src={
              filter.kind === "ACCESSORY"
                ? "/catalog/photos/helmet.png"
                : "/catalog/photos/r1-black.png"
            }
            alt=""
            className="hero-bike"
          />
        </div>
      </section>
      <div className="container catalog-content">
        <div className="catalog-layout">
          <aside className="desktop-filters" aria-label="Bộ lọc sản phẩm">
            <h2 className="sidebar-title">Bộ lọc</h2>
            {!drawerOpen && filterControls}
          </aside>
          <section aria-label="Danh sách sản phẩm">
            <div className="results-toolbar">
              <div>
                <p className="eyebrow">BỘ SƯU TẬP</p>
                <h2 aria-live="polite">
                  {data.data ? `${data.data.total} sản phẩm` : "Sản phẩm"}
                </h2>
              </div>
              <div className="toolbar-actions">
                <button
                  className="button subtle mobile-filter"
                  onClick={() => {
                    setDrawerOpen(true);
                    drawer.current?.showModal();
                  }}
                >
                  ☷ Bộ lọc
                </button>
                <label className="sort-label">
                  Sắp xếp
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
                </label>
              </div>
            </div>
            <form
              className="catalog-search"
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                update({
                  q: String(
                    new FormData(e.currentTarget).get("q") ?? "",
                  ).trim(),
                });
              }}
            >
              <input
                key={filter.q}
                name="q"
                aria-label="Từ khóa"
                defaultValue={filter.q}
                placeholder="Tìm theo tên sản phẩm…"
              />
              <button className="button subtle">Tìm kiếm</button>
            </form>
            {applied.length > 0 && (
              <div className="applied-filters" aria-label="Bộ lọc đang áp dụng">
                {applied.map(([key, label]) => (
                  <button
                    key={key}
                    aria-label={`Xóa lọc: ${label}`}
                    onClick={() =>
                      update({
                        [key]: "",
                        ...(key === "kind" ? { category_id: "" } : {}),
                      })
                    }
                  >
                    {label}
                    <span aria-hidden="true">×</span>
                  </button>
                ))}
              </div>
            )}
            {data.isPending ? (
              <Loading />
            ) : data.isError ? (
              <ErrorState
                retry={() => {
                  void data.refetch();
                  void facets.refetch();
                }}
              />
            ) : data.data.total === 0 ? (
              <div className="state-panel">
                <span className="state-symbol" aria-hidden="true">
                  ⌕
                </span>
                <h2>Chưa có sản phẩm phù hợp</h2>
                <p>Thử thay đổi từ khóa hoặc bỏ bớt bộ lọc.</p>
                <button
                  className="button primary"
                  onClick={() => setParams({})}
                >
                  Xóa bộ lọc
                </button>
              </div>
            ) : (
              <>
                <div className="product-grid">
                  {data.data.items.map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      from={location.pathname + location.search}
                    />
                  ))}
                </div>
                {data.data.pages > 1 && (
                  <nav className="pagination" aria-label="Phân trang">
                    <button
                      aria-label="Trang trước"
                      disabled={data.data.page === 1}
                      onClick={() =>
                        update({ page: String(data.data.page - 1) })
                      }
                    >
                      ←
                    </button>
                    {Array.from({ length: data.data.pages }, (_, i) => (
                      <button
                        key={i}
                        aria-current={
                          data.data.page === i + 1 ? "page" : undefined
                        }
                        onClick={() => update({ page: String(i + 1) })}
                      >
                        {i + 1}
                      </button>
                    ))}
                    <button
                      aria-label="Trang sau"
                      disabled={data.data.page === data.data.pages}
                      onClick={() =>
                        update({ page: String(data.data.page + 1) })
                      }
                    >
                      →
                    </button>
                  </nav>
                )}
              </>
            )}
          </section>
        </div>
      </div>
      <dialog
        className="filter-dialog"
        ref={drawer}
        aria-labelledby="drawer-title"
        onClose={() => setDrawerOpen(false)}
      >
        <div className="drawer-top">
          <h2 id="drawer-title">Lọc sản phẩm</h2>
          <button
            className="button subtle"
            onClick={() => drawer.current?.close()}
            aria-label="Đóng bộ lọc"
          >
            ✕
          </button>
        </div>
        <div className="drawer-content">{drawerOpen && filterControls}</div>
        <div className="drawer-footer">
          <button
            className="button primary"
            onClick={() => drawer.current?.close()}
          >
            Xem kết quả{data.data ? ` (${data.data.total})` : ""}
          </button>
        </div>
      </dialog>
    </>
  );
}
