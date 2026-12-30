import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { ArrowIcon, CloseIcon, TrashIcon } from "../../shared/ui/icons";
import { ProductImage } from "../../shared/ui/ProductCard";
import { ErrorState, Loading } from "../../shared/ui/States";
import { catalogRepository } from "../catalog/api/repository";
import { money } from "@veloaxis/domain/catalog";
import {
  clearCart,
  dismissHeld,
  MAX_PER_SKU,
  reloadCart,
  setCartOpen,
  setQuantity,
  toggleAllCartSelection,
  toggleCartSelection,
  useCartLines,
  useCartOpen,
  useServerCart,
} from "./cart";
import "./cart.css";
import { CartSync } from "./serverCart";

const unavailableText: Record<string, string> = {
  OUT_OF_STOCK: "Không đủ hàng",
  PRODUCT_UNAVAILABLE: "Sản phẩm đã ngừng bán",
  INVALID_QUANTITY: "Số lượng không hợp lệ (tối đa 10)",
};

export function CartButton({ icon }: { icon: ReactNode }) {
  const count = useCartLines().reduce((sum, line) => sum + line.quantity, 0);
  return (
    <button
      type="button"
      className="header-icon header-cart"
      aria-haspopup="dialog"
      aria-label={`Giỏ hàng, ${count} sản phẩm`}
      onClick={() => setCartOpen(true)}
    >
      {icon}
      <span className="cart-badge">{count}</span>
    </button>
  );
}

export function CartDrawer() {
  const open = useCartOpen();
  const dialog = useRef<HTMLDialogElement>(null);
  const location = useLocation();
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open) dialog.current?.close();
  }, [open]);
  useEffect(() => setCartOpen(false), [location.pathname]);
  return (
    <>
    <CartSync />
    <dialog
      ref={dialog}
      className="cart-drawer"
      aria-labelledby="cart-title"
      onClose={() => setCartOpen(false)}
      onClick={(event) => {
        if (event.target === dialog.current) setCartOpen(false);
      }}
    >
      {open && <CartContent />}
    </dialog>
    </>
  );
}

function CartContent() {
  const lines = useCartLines();
  const state = useServerCart();
  const server = state && state !== "pending" ? state : null;
  const held = server?.held ?? [];
  // Giỏ máy chủ đã kèm tên và giá; danh mục chỉ cần cho giỏ vãng lai và dòng chưa đồng bộ.
  const ids = (server ? held : lines).map((line) => line.variant_id);
  const query = useQuery({
    queryKey: ["cart", "variants", ids],
    queryFn: ({ signal }) => catalogRepository.variants(ids, signal),
    enabled: ids.length > 0,
    placeholderData: (previous) => previous,
  });
  const found = (id: string) => query.data?.find((item) => item.variant.id === id);
  const items = server
    ? server.items.map((item) => ({
        variant_id: item.variant_id,
        quantity: item.quantity,
        selected: item.selected !== false,
        name: item.product_name ?? "Sản phẩm không còn bán",
        detail: [item.color, item.size].filter(Boolean).join(" · "),
        image: item.image,
        price: item.unit_price,
        problem: item.unavailable_reason
          ? (unavailableText[item.unavailable_reason] ?? "Chưa thể đặt")
          : "",
      }))
    : lines.map((line) => {
        const entry = found(line.variant_id);
        return {
          variant_id: line.variant_id,
          quantity: line.quantity,
          selected: line.selected !== false,
          name: entry?.product.name ?? "Sản phẩm không còn bán",
          detail: [entry?.variant.color, entry?.variant.size].filter(Boolean).join(" · "),
          image: entry?.variant.image ?? null,
          price: entry?.variant.price ?? null,
          problem: entry ? (entry.variant.inStock ? "" : "Hết hàng") : "Sản phẩm đã ngừng bán",
        };
      });
  const selectedItems = items.filter((item) => item.selected);
  const selectable = items.filter((item) => !server || !item.problem);
  const allSelected = selectable.length > 0 && selectable.every((item) => item.selected);
  const subtotal = selectedItems.reduce(
    (sum, item) => sum + (item.problem && server ? 0 : (item.price ?? 0) * item.quantity),
    0,
  );
  const blocked =
    selectedItems.length === 0 || selectedItems.some((item) => item.problem);
  const loading =
    state === "pending" ||
    server?.status === "loading" ||
    (!server && lines.length > 0 && !query.data);
  const failed = server ? server.status === "error" : lines.length > 0 && query.isError;

  return (
    <div className="cart-panel">
      <div className="cart-head">
        <h2 id="cart-title">Giỏ hàng</h2>
        <button
          type="button"
          className="cart-icon-button"
          aria-label="Đóng giỏ hàng"
          onClick={() => setCartOpen(false)}
        >
          <CloseIcon />
        </button>
      </div>
      {server?.notice && (
        <p className="form-alert" role="alert">
          {server.notice}
        </p>
      )}
      {held.length > 0 && (
        <div className="cart-held">
          <strong>Chưa đồng bộ vào tài khoản</strong>
          <ul>
            {held.map((line) => (
              <li key={line.variant_id}>
                {found(line.variant_id)?.product.name ?? line.variant_id} × {line.quantity}:{" "}
                {unavailableText[line.reason] ?? "Chưa thêm được"}
              </li>
            ))}
          </ul>
          <button type="button" className="link-button" onClick={dismissHeld}>
            Bỏ các dòng này
          </button>
        </div>
      )}
      {failed ? (
        <ErrorState
          title="Chưa tải được giỏ hàng"
          retry={() => void (server ? reloadCart() : query.refetch())}
        />
      ) : loading ? (
        <Loading />
      ) : items.length === 0 ? (
        <p>Giỏ hàng đang trống.</p>
      ) : (
        <>
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "0.9rem",
              marginBottom: "8px",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={allSelected}
              onChange={(e) => toggleAllCartSelection(e.target.checked)}
            />
            <span>
              Chọn tất cả ({selectedItems.length}/{items.length} sản phẩm)
            </span>
          </label>
          <ul className="cart-lines">
            {items.map(({ variant_id, quantity, selected, name, detail, image, price, problem }) => {
              return (
                <li key={variant_id}>
                  <input
                    type="checkbox"
                    aria-label={`Chọn ${name}`}
                    checked={selected}
                    onChange={(e) =>
                      toggleCartSelection(variant_id, e.target.checked)
                    }
                    style={{ alignSelf: "center", marginRight: "4px" }}
                  />
                  <ProductImage src={image ?? ""} alt={name} />
                  <div className="cart-line-info">
                    <strong>{name}</strong>
                    {detail && <span>{detail}</span>}
                    {price !== null && <span>{money(price)} / sản phẩm</span>}
                    {problem && <span className="field-error">{problem}</span>}
                    <strong className="cart-line-total">{money((price ?? 0) * quantity)}</strong>
                    <div className="cart-line-actions">
                    <div className="quantity-control">
                      <button
                        type="button"
                        aria-label={`Giảm số lượng ${name}`}
                        disabled={quantity <= 1}
                        onClick={() => setQuantity(variant_id, quantity - 1)}
                      >
                        −
                      </button>
                      <output>{quantity}</output>
                      <button
                        type="button"
                        aria-label={`Tăng số lượng ${name}`}
                        disabled={Boolean(problem) || quantity >= MAX_PER_SKU}
                        onClick={() => setQuantity(variant_id, quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                      <button
                      type="button"
                      className="cart-remove"
                      aria-label={`Xóa ${name}`}
                      onClick={() => setQuantity(variant_id, 0)}
                    >
                      <TrashIcon />
                    </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="cart-shipping">
            <span>Phí giao hàng</span>
            <span>Miễn phí</span>
          </p>
          <dl className="cart-totals">
            <div>
              <dt>Tạm tính ({selectedItems.length} sản phẩm đã chọn)</dt>
              <dd>{money(subtotal)}</dd>
            </div>
          </dl>
          {blocked ? (
            <p className="field-error">
              {selectedItems.length === 0
                ? "Hãy chọn ít nhất 1 sản phẩm để thanh toán."
                : "Bỏ chọn hoặc xóa sản phẩm chưa mua được để tiếp tục."}
            </p>
          ) : (
            <Link
              className="button primary cart-submit"
              to="/checkout"
              onClick={() => setCartOpen(false)}
            >
              Tiến hành đặt hàng ({selectedItems.length}) <ArrowIcon />
            </Link>
          )}
        </>
      )}
      {items.length > 0 && !loading && (
        <button type="button" className="cart-continue" onClick={clearCart}>
          Xóa toàn bộ
        </button>
      )}
      <button
        type="button"
        className={items.length === 0 ? "button primary cart-submit" : "cart-continue"}
        onClick={() => setCartOpen(false)}
      >
        Tiếp tục mua sắm
      </button>
    </div>
  );
}
