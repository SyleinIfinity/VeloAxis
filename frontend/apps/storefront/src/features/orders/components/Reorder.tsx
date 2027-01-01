import { catalogRepository, isLocalCatalog } from "../../catalog/api/repository";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, type ReactNode } from "react";
import { Link } from "react-router";
import { ProductImage } from "../../../shared/ui/ProductCard";
import type { Order, OrderLine } from "@veloaxis/domain/order-model";

function ProductLink({
  line,
  className,
  children,
}: {
  line: OrderLine;
  className: string;
  children: ReactNode;
}) {
  const client = useQueryClient();
  const search = new URLSearchParams({ variant_id: line.variant_id });
  return (
    <Link
      className={className}
      to={`/products/${encodeURIComponent(line.product_slug)}?${search}`}
      onClick={() => {
        // Trang sản phẩm phải tải lại giá và tồn, kể cả khi vừa xem SKU này.
        client.removeQueries({
          queryKey: ["product", line.product_slug],
          exact: true,
        });
      }}
    >
      {children}
    </Link>
  );
}

export function Reorder({
  items: ordered,
  secondary = false,
}: Pick<Order, "items"> & { secondary?: boolean }) {
  const look = secondary ? "button subtle" : "button primary";
  const dialog = useRef<HTMLDialogElement>(null);
  const ids = ordered.map((line) => line.variant_id);
  const query = useQuery({
    queryKey: ["catalog", "reorder", ids],
    enabled: !isLocalCatalog && ids.length > 0,
    queryFn: ({ signal }) => catalogRepository.variants(ids, signal),
  });
  if (!ordered.length) return null;
  if (!isLocalCatalog && query.isPending)
    return <span role="status">Đang kiểm tra sản phẩm…</span>;
  if (query.isError)
    return (
      <button type="button" onClick={() => void query.refetch()}>
        Thử lại kiểm tra sản phẩm
      </button>
    );
  const current = new Map(
    query.data?.map((entry) => [entry.variant.id, entry]),
  );
  const items = isLocalCatalog
    ? ordered
    : ordered.flatMap((line) => {
        const entry = current.get(line.variant_id);
        return entry
          ? [
              {
                ...line,
                product_slug: entry.product.slug,
                product_name: entry.product.name,
                image: entry.variant.image,
                color: entry.variant.color,
                size: entry.variant.size,
                in_stock: entry.variant.inStock,
              },
            ]
          : [];
      });
  if (!items.length) return <span>Sản phẩm không còn bán.</span>;
  if (items.every((line) => line.in_stock === false)) return <span>Sản phẩm tạm hết hàng.</span>;
  if (ordered.length === 1)
    return (
      <ProductLink line={items[0]} className={look}>
        Mua lại
      </ProductLink>
    );

  return (
    <>
      <button
        type="button"
        className={look}
        onClick={() => dialog.current?.showModal()}
      >
        Mua lại
      </button>
      <dialog
        className="order-dialog reorder-dialog"
        ref={dialog}
        aria-labelledby="reorder-title"
        aria-describedby="reorder-description"
      >
        <h2 id="reorder-title">Chọn sản phẩm đặt lại</h2>
        <p id="reorder-description">
          Chọn từng sản phẩm để xem giá và tình trạng hàng hiện tại trước khi
          mua.
        </p>
        <ul>
          {items.map((line) => (
            <li key={line.variant_id}>
              {line.in_stock === false ? (
                <p className="reorder-item">
                  <span>
                    <strong>{line.product_name}</strong>
                    <span>{[line.color, line.size].filter(Boolean).join(" · ")} · Tạm hết hàng</span>
                  </span>
                </p>
              ) : (
              <ProductLink line={line} className="reorder-item">
                <ProductImage src={line.image} alt="" />
                <span>
                  <strong>{line.product_name}</strong>
                  <span>
                    {[line.color, line.size, line.sku]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <span aria-hidden="true">→</span>
              </ProductLink>
              )}
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="button subtle"
          onClick={() => dialog.current?.close()}
        >
          Đóng
        </button>
      </dialog>
    </>
  );
}
