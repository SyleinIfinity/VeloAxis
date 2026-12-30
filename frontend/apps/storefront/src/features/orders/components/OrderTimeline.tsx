import type { Order } from "@veloaxis/domain/order-model";
import { orderLabels, OrderTime } from "./OrderInfo";

/** Mốc mới nhất đứng đầu và được đánh dấu là mốc hiện tại. */
export function OrderTimeline({ history }: Pick<Order, "history">) {
  const events = [...history].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  if (!events.length) return <p>Chưa có cập nhật vận chuyển.</p>;
  return (
    <ol className="order-timeline">
      {events.map(({ status, at }, index) => (
        <li key={`${at}-${index}`} data-status={status} aria-current={index === 0 ? "step" : undefined}>
          <strong>{orderLabels[status]}</strong>
          <OrderTime at={at} />
        </li>
      ))}
    </ol>
  );
}
