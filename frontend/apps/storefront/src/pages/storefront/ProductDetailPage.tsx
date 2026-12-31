import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router";
import { addToCart, MAX_PER_SKU, setCartOpen } from "../../features/cart/cart";
import { ArrowIcon, BagIcon } from "../../shared/ui/icons";
import { catalogRepository } from "../../features/catalog/api/repository";
import { money, type Product } from "@veloaxis/domain/catalog";
import { ProductImage, StockBadge } from "../../shared/ui/ProductCard";
import { ErrorState, Loading, NotFound } from "../../shared/ui/States";
import { FavoriteButton } from "../../features/account/FavoriteButton";

export function ProductDetailPage() {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const variantId = params.get("variant_id");
  const result = useQuery({
    queryKey: ["product", slug],
    staleTime: 0,
    queryFn: ({ signal }) => catalogRepository.detail(slug, signal),
  });
  if (result.isPending)
    return (
      <div className="container">
        <Loading />
      </div>
    );
  if (result.isError)
    return (
      <ErrorState
        retry={() => {
          void result.refetch();
        }}
      />
    );
  if (!result.data) return <NotFound />;
  return (
    <ProductDetail key={slug} product={result.data} variantId={variantId} />
  );
}
function ProductDetail({
  product,
  variantId,
}: {
  product: Product;
  variantId: string | null;
}) {
  const requested = product.variants.find((v) => v.id === variantId);
  const initial =
    requested ??
    (variantId === null && product.variants.length === 1
      ? product.variants[0]
      : undefined);
  const location = useLocation();
  const navigate = useNavigate();
  const from =
    typeof location.state?.from === "string" &&
    location.state.from.startsWith("/products?")
      ? location.state.from
      : "/products";
  const [color, setColor] = useState(initial?.color ?? "");
  const [size, setSize] = useState(initial?.size ?? "");
  const [quantity, setQuantity] = useState("1");
  const [galleryImage, setGalleryImage] = useState<string>();
  const colors = [...new Set(product.variants.map((v) => v.color))].filter(
    Boolean,
  );
  const sizes = [...new Set(product.variants.map((v) => v.size))].filter(
    Boolean,
  );
  const [defaultConfirmed, setDefaultConfirmed] = useState(Boolean(initial));
  const candidates = product.variants.filter(
    (v) =>
      v.color === color &&
      v.size === size &&
      (Boolean(color || size) || defaultConfirmed),
  );
  const selected =
    requested ??
    (variantId === null && candidates.length === 1 ? candidates[0] : undefined);
  const configurations = product.variants.filter(
    (v) => v.color === color && v.size === size,
  );
  const quantityValid =
    /^\d+$/.test(quantity) &&
    Number.isSafeInteger(Number(quantity)) &&
    Number(quantity) > 0 &&
    Number(quantity) <= MAX_PER_SKU;
  const buyable = Boolean(selected?.inStock && quantityValid);
  const prices = product.variants.map((v) => v.price);
  const categoryName =
    product.kind === "ACCESSORY"
      ? "Phụ kiện"
      : (product.categoryName ?? "")
            .toLocaleLowerCase("vi-VN")
            .startsWith("xe đạp")
        ? (product.categoryName ?? "Xe đạp")
        : `Xe đạp ${product.categoryName?.toLowerCase() ?? ""}`;
  const categoryLink =
    from !== "/products"
      ? from
      : `/products?${new URLSearchParams(
          product.kind === "ACCESSORY"
            ? { kind: product.kind }
            : { kind: product.kind, category_id: product.category },
        )}`;
  const image = galleryImage ?? selected?.image ?? product.images[0] ?? "";
  const gallery = selected?.images ?? product.images;
  useEffect(() => {
    document.title = `${product.name} | VeloAxis`;
  }, [product.name]);
  useEffect(() => {
    if (requested) {
      setColor(requested.color);
      setSize(requested.size);
      setDefaultConfirmed(true);
      setGalleryImage(undefined);
    }
  }, [requested]);
  function setVariantOnUrl(id?: string) {
    if ((id ?? null) === variantId) return;
    const search = new URLSearchParams(location.search);
    if (id) search.set("variant_id", id);
    else search.delete("variant_id");
    navigate(
      { pathname: location.pathname, search: search.toString() },
      { replace: true, state: location.state },
    );
  }
  function chooseColor(value: string) {
    setColor(value);
    setGalleryImage(undefined);
    if (
      !product.variants.some(
        (v) => v.color === value && v.size === size && v.inStock,
      )
    )
      setSize("");
    const candidates = product.variants.filter(
      (v) => v.color === value && v.inStock,
    );
    if (candidates.length === 1) {
      setSize(candidates[0].size);
      setVariantOnUrl(candidates[0].id);
    } else {
      const exact = candidates.filter((v) => v.size === size);
      setVariantOnUrl(exact.length === 1 ? exact[0].id : undefined);
    }
  }
  return (
    <div className="container detail-page">
      <nav className="breadcrumb" aria-label="Đường dẫn">
        <Link to="/">Trang chủ</Link>
        <span aria-hidden="true">›</span>
        <Link to={categoryLink}>{categoryName}</Link>
      </nav>
      <div className="detail-layout">
        <section aria-label="Ảnh sản phẩm">
          <div className="detail-image">
            <ProductImage
              src={image}
              priority
              alt={`${product.name}${selected?.color ? ` — ${selected.color}` : ""}`}
            />
          </div>
          <div className="thumbnails">
            {gallery.map((src, i) => (
              <button
                key={src}
                aria-label={`Xem ảnh ${i + 1}`}
                aria-pressed={image === src}
                onClick={() => setGalleryImage(src)}
              >
                <ProductImage src={src} alt="" />
              </button>
            ))}
          </div>
        </section>
        <section className="detail-info">
          <p className="detail-category">{categoryName}</p>
          <h1>{product.name}</h1>
          <div className="detail-price-row">
            <p
              className={`detail-price ${selected && selected.price < selected.listPrice ? "on-sale" : ""}`}
              data-testid="selected-price"
            >
              {!selected && Math.min(...prices) !== Math.max(...prices) && (
                <small>Từ </small>
              )}
              {money(selected?.price ?? Math.min(...prices))}
            </p>
            {selected && selected.price < selected.listPrice && (
              <del>{money(selected.listPrice)}</del>
            )}
          </div>
          <p className="description">{product.description}</p>
          {variantId !== null && !requested && !selected && (
            <p role="alert" className="field-error">
              Phiên bản trong liên kết không hợp lệ. Vui lòng chọn lại màu và
              kích cỡ.
            </p>
          )}
          {colors.length > 0 && (
            <fieldset className="variant-group">
              <legend>Màu sắc</legend>
              <div className="option-list">
                {colors.map((c) => (
                  <button
                    key={c}
                    aria-label={c}
                    aria-pressed={color === c}
                    disabled={
                      !product.variants.some((v) => v.color === c && v.inStock)
                    }
                    onClick={() => chooseColor(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {sizes.length > 0 && (
            <fieldset className="variant-group">
              <legend>Kích cỡ</legend>
              <div className="option-list">
                {sizes.map((s) => (
                  <button
                    key={s}
                    aria-label={s}
                    aria-pressed={size === s}
                    disabled={
                      !product.variants.some(
                        (v) =>
                          (!color || v.color === color) &&
                          v.size === s &&
                          v.inStock,
                      )
                    }
                    onClick={() => {
                      setSize(s);
                      const exact = product.variants.filter(
                        (v) => v.color === color && v.size === s && v.inStock,
                      );
                      setVariantOnUrl(
                        exact.length === 1 ? exact[0].id : undefined,
                      );
                      setGalleryImage(undefined);
                    }}
                  >
                    {s}
                    {!product.variants.some(
                      (v) =>
                        (!color || v.color === color) &&
                        v.size === s &&
                        v.inStock,
                    ) && (
                      <small>
                        {product.variants.some(
                          (v) => (!color || v.color === color) && v.size === s,
                        )
                          ? " · Hết"
                          : " · Không bán"}
                      </small>
                    )}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {configurations.length > 1 && (
            <fieldset className="variant-group">
              <legend>Cấu hình</legend>
              <div className="option-list">
                {configurations.map((v) => (
                  <button
                    key={v.id}
                    disabled={!v.inStock}
                    aria-pressed={selected?.id === v.id}
                    onClick={() => {
                      setGalleryImage(undefined);
                      setVariantOnUrl(v.id);
                    }}
                  >
                    {[
                      v.sku ?? v.id,
                      ...Object.entries(v.options ?? {}).map(
                        ([key, value]) => key + " · " + value,
                      ),
                    ].join(" · ")}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {colors.length === 0 &&
            sizes.length === 0 &&
            product.variants.length === 1 &&
            !selected && (
              <button
                className="button subtle"
                onClick={() => {
                  setDefaultConfirmed(true);
                  setVariantOnUrl(product.variants[0]?.id);
                }}
              >
                Chọn phiên bản tiêu chuẩn
              </button>
            )}
          <div className="quantity-row">
            <label className="visually-hidden" htmlFor="quantity">
              Số lượng
            </label>
            <div className="quantity-control">
              <button
                aria-label="Giảm số lượng"
                disabled={!quantityValid || Number(quantity) <= 1}
                onClick={() => setQuantity(String(Number(quantity) - 1))}
              >
                −
              </button>
              <input
                id="quantity"
                type="number"
                min="1"
                max={MAX_PER_SKU}
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                aria-invalid={!quantityValid}
                aria-describedby={!quantityValid ? "quantity-error" : undefined}
              />
              <button
                aria-label="Tăng số lượng"
                disabled={!quantityValid || Number(quantity) >= MAX_PER_SKU}
                onClick={() => setQuantity(String(Number(quantity) + 1))}
              >
                +
              </button>
            </div>
            <StockBadge
              inStock={
                selected
                  ? selected.inStock
                  : product.variants.some((v) => v.inStock)
              }
            />
          </div>
          {!quantityValid && (
            <p className="field-error" id="quantity-error">
              Số lượng phải là số nguyên từ 1 đến {MAX_PER_SKU}.
            </p>
          )}
          <div className="purchase-actions">
            <button
              type="button"
              className="button add-button"
              disabled={!buyable}
              onClick={() => {
                addToCart(selected!.id, Number(quantity));
                setCartOpen(true);
              }}
            >
              <BagIcon /> Thêm vào giỏ
            </button>
            <button
              className="button primary buy-button"
              disabled={!buyable}
              onClick={() =>
                navigate(
                  `/checkout?${new URLSearchParams({ variant_id: selected!.id, quantity: String(Number(quantity)) })}`,
                )
              }
            >
              Mua ngay <ArrowIcon />
            </button>
          </div>
          <div className="detail-meta">
            <p className="selection-hint" aria-live="polite">
              {selected
                ? `SKU · ${selected.sku ?? selected.id}`
                : "Chọn màu sắc và kích cỡ để xem đúng phiên bản."}
            </p>
            {!!selected?.releases?.length && <span>Có voucher</span>}
            <FavoriteButton variantId={selected?.id} />
          </div>
          <details className="detail-specs" open>
            <summary>
              <h2>Thông số kỹ thuật</h2>
            </summary>
            <dl>
              {Object.entries({
                ...product.specs,
                ...selected?.specs,
                ...selected?.options,
              }).map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </details>
        </section>
      </div>
    </div>
  );
}
