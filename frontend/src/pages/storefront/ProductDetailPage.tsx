import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router";
import { catalogRepository } from "../../features/catalog/api/repository";
import {
  money,
  type Product,
  type Variant,
} from "../../features/catalog/model/catalog";
import { ProductImage, StockBadge } from "../../shared/ui/ProductCard";
import { ErrorState, Loading, NotFound } from "../../shared/ui/States";

export function ProductDetailPage() {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const result = useQuery({
    queryKey: ["product", slug],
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
  const product = result.data;
  const requestedVariant = product.variants.find(
    (variant) => variant.id === params.get("variant_id"),
  );
  const initialVariant =
    requestedVariant ??
    (product.variants.length === 1 ? product.variants[0] : undefined);
  return (
    <ProductDetail
      key={`${slug}:${initialVariant?.id ?? ""}`}
      product={product}
      initialVariant={initialVariant}
    />
  );
}
function ProductDetail({
  product,
  initialVariant,
}: {
  product: Product;
  initialVariant?: Variant;
}) {
  const location = useLocation();
  const from =
    typeof location.state?.from === "string" &&
    location.state.from.startsWith("/products?")
      ? location.state.from
      : "/products";
  const [color, setColor] = useState(initialVariant?.color ?? "");
  const [size, setSize] = useState(initialVariant?.size ?? "");
  const [quantity, setQuantity] = useState("1");
  const [galleryImage, setGalleryImage] = useState<string>();
  const dialog = useRef<HTMLDialogElement>(null);
  const colors = [...new Set(product.variants.map((v) => v.color))].filter(
    Boolean,
  );
  const sizes = [...new Set(product.variants.map((v) => v.size))].filter(
    Boolean,
  );
  const selected =
    initialVariant?.color === color && initialVariant.size === size
      ? initialVariant
      : product.variants.find((v) => v.color === color && v.size === size);
  const quantityValid =
    /^\d+$/.test(quantity) &&
    Number.isSafeInteger(Number(quantity)) &&
    Number(quantity) > 0;
  const buyable = Boolean(selected?.inStock && quantityValid);
  const prices = product.variants.map((v) => v.price);
  const image = galleryImage ?? selected?.image ?? product.images[0];
  useEffect(() => {
    document.title = `${product.name} | VeloAxis`;
  }, [product.name]);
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
    if (candidates.length === 1) setSize(candidates[0].size);
  }
  return (
    <div className="container detail-page">
      <nav className="breadcrumb" aria-label="Đường dẫn">
        <Link to={from}>Sản phẩm</Link>
        <span aria-hidden="true">/</span>
        <span>{product.name}</span>
      </nav>
      <div className="detail-layout">
        <section aria-label="Ảnh sản phẩm">
          <div className="detail-image">
            <ProductImage
              src={image}
              alt={`${product.name}${selected?.color ? ` — ${selected.color}` : ""}`}
            />
          </div>
          <div className="thumbnails">
            {product.images.map((src, i) => (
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
          <p className="eyebrow">
            {product.brand} / {product.kind === "BIKE" ? "XE ĐẠP" : "PHỤ KIỆN"}
          </p>
          <h1>{product.name}</h1>
          <div className="accent-line" />
          <div className="detail-price-row">
            <div>
              <p className="detail-price" data-testid="selected-price">
                {!selected && Math.min(...prices) !== Math.max(...prices) && (
                  <small>Từ </small>
                )}
                {money(selected?.price ?? Math.min(...prices))}
              </p>
              {selected && selected.price < selected.listPrice && (
                <del>{money(selected.listPrice)}</del>
              )}
            </div>
            <StockBadge
              inStock={
                selected
                  ? selected.inStock
                  : product.variants.some((v) => v.inStock)
              }
            />
          </div>
          <p className="description">{product.description}</p>
          {colors.length > 0 && (
            <fieldset className="variant-group">
              <legend>Màu sắc {color && <span> / {color}</span>}</legend>
              <div className="option-list">
                {colors.map((c) => (
                  <button
                    key={c}
                    aria-pressed={color === c}
                    disabled={
                      !product.variants.some((v) => v.color === c && v.inStock)
                    }
                    onClick={() => chooseColor(c)}
                  >
                    <span
                      className="color-dot"
                      style={{
                        background:
                          c === "Đen"
                            ? "#20272c"
                            : c === "Xanh"
                              ? "#66765b"
                              : "#ef6a20",
                      }}
                    />
                    {c}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {sizes.length > 0 && (
            <fieldset className="variant-group">
              <legend>
                {product.kind === "BIKE" ? "Kích thước khung" : "Kích cỡ"}
              </legend>
              <div className="option-list">
                {sizes.map((s) => (
                  <button
                    key={s}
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
                      setGalleryImage(undefined);
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <div className="quantity-row">
            <label htmlFor="quantity">Số lượng</label>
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
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                aria-invalid={!quantityValid}
                aria-describedby={!quantityValid ? "quantity-error" : undefined}
              />
              <button
                aria-label="Tăng số lượng"
                disabled={
                  !quantityValid || !Number.isSafeInteger(Number(quantity) + 1)
                }
                onClick={() => setQuantity(String(Number(quantity) + 1))}
              >
                +
              </button>
            </div>
          </div>
          {!quantityValid && (
            <p className="field-error" id="quantity-error">
              Số lượng phải là số nguyên dương.
            </p>
          )}
          <p className="selection-hint" aria-live="polite">
            {selected
              ? `SKU: ${selected.id}`
              : "Chọn màu sắc và kích cỡ để xem đúng phiên bản."}
          </p>
          <button
            className="button primary buy-button"
            disabled={!buyable}
            onClick={() => dialog.current?.showModal()}
          >
            Mua ngay <span aria-hidden="true">↗</span>
          </button>
        </section>
      </div>
      <section className="spec-section">
        <div>
          <p className="eyebrow">CHI TIẾT TẠO KHÁC BIỆT</p>
          <h2>Thông số kỹ thuật</h2>
          <p>Thông tin của {product.name}.</p>
        </div>
        <dl>
          {Object.entries(product.specs).map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <dialog
        className="handoff-dialog"
        ref={dialog}
        aria-labelledby="handoff-title"
      >
        <p className="eyebrow">LỰA CHỌN CỦA BẠN</p>
        <h2 id="handoff-title">Sẵn sàng cho bước tiếp theo</h2>
        <p>
          {product.name} · {selected?.color} {selected?.size}
        </p>
        <p>Số lượng: {quantity}</p>
        <p>
          Checkout chưa được tích hợp trong bản local. Lựa chọn này chưa tạo đơn
          và chưa giữ tồn kho.
        </p>
        <p className="selection-hint">SKU: {selected?.id}</p>
        <button
          className="button primary"
          onClick={() => dialog.current?.close()}
        >
          Tiếp tục xem sản phẩm
        </button>
      </dialog>
    </div>
  );
}
