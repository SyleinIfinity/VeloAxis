import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { ArrowIcon, CloseIcon, TrashIcon } from "../../shared/ui/icons";
import { ProductImage } from "../../shared/ui/ProductCard";
import { ErrorState, Loading } from "../../shared/ui/States";
import { catalogRepository } from "../catalog/api/repository";
import { money } from "@veloaxis/domain/catalog";
import {
  MAX_PER_SKU,
  setCartOpen,
  setQuantity,
  toggleAllCartSelection,
  toggleCartSelection,
  useCartLines,
  useCartOpen,
} from "./cart";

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
  );
}

function CartContent() {
  const lines = useCartLines();
  const ids = lines.map((line) => line.variant_id);
  const query = useQuery({
    queryKey: ["cart", "variants", ids],
    queryFn: ({ signal }) => catalogRepository.variants(ids, signal),
    placeholderData: (previous) => previous,
  });
  const items = lines.map((line) => ({
    ...line,
    selected: line.selected !== false,
    found: query.data?.find((item) => item.variant.id === line.variant_id),
  }));
  const selectedItems = items.filter((item) => item.selected);
  const allSelected = items.length > 0 && selectedItems.length === items.length;
  const subtotal = selectedItems.reduce(
    (sum, item) => sum + (item.found?.variant.price ?? 0) * item.quantity,
    0,
  );
  const blocked =
    selectedItems.length === 0 ||
    selectedItems.some((item) => !item.found?.variant.inStock);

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
      {lines.length === 0 ? (
        <p>Giỏ hàng đang trống.</p>
      ) : query.isError ? (
        <ErrorState
          title="Chưa tải được giỏ hàng"
          retry={() => void query.refetch()}
        />
      ) : !query.data ? (
        <Loading />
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
            {items.map(({ variant_id, quantity, selected, found }) => {
              const name = found?.product.name ?? "Sản phẩm không còn bán";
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
                  {found && (
                    <ProductImage src={found.variant.image} alt={name} />
                  )}
                  <div className="cart-line-info">
                    <strong>{name}</strong>
                    {found && (
                      <>
                        <span>
                          {[found.variant.color, found.variant.size]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                        <span>{money(found.variant.price)} / sản phẩm</span>
                        {!found.variant.inStock && (
                          <span className="field-error">Hết hàng</span>
                        )}
                      </>
                    )}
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
                        disabled={
                          !found?.variant.inStock || quantity >= MAX_PER_SKU
                        }
                        onClick={() => setQuantity(variant_id, quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div className="cart-line-end">
                    <strong>
                      {money((found?.variant.price ?? 0) * quantity)}
                    </strong>
                    <button
                      type="button"
                      className="cart-remove"
                      aria-label={`Xóa ${name}`}
                      onClick={() => setQuantity(variant_id, 0)}
                    >
                      <TrashIcon />
                    </button>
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
                : "Bỏ chọn hoặc xóa sản phẩm hết hàng để tiếp tục."}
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
      <button
        type="button"
        className="cart-continue"
        onClick={() => setCartOpen(false)}
      >
        Tiếp tục mua sắm
      </button>
    </div>
  );
}
