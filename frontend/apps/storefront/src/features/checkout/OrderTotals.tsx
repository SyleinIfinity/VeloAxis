import { money } from "@veloaxis/domain/catalog";
import type { Quote } from "@veloaxis/domain/order-model";

export function OrderTotals({
  quote,
  totalClass,
  totalLabel,
}: {
  quote: Pick<Quote, "subtotal" | "discount_amount" | "shipping_fee" | "total">;
  totalClass: string;
  totalLabel: string;
}) {
  return (
    <>
      <div>
        <dt>Tạm tính</dt>
        <dd>{money(quote.subtotal)}</dd>
      </div>
      {(quote.discount_amount ?? 0) > 0 && (
        <div className="total-discount">
          <dt>Giảm giá Voucher</dt>
          <dd>−{money(quote.discount_amount ?? 0)}</dd>
        </div>
      )}
      <div>
        <dt>Phí giao hàng</dt>
        <dd>{quote.shipping_fee ? money(quote.shipping_fee) : "Miễn phí"}</dd>
      </div>
      <div className={totalClass}>
        <dt>{totalLabel}</dt>
        <dd>{money(quote.total)}</dd>
      </div>
    </>
  );
}
