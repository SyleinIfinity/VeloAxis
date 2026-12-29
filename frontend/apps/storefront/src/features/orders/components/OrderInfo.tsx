import { Link } from "react-router";
import {
  OrderError,
  type Order,
  type OrderStatus,
  type PaymentStatus,
} from "@veloaxis/domain/order-model";
import "./orders.css";

export const cancelPendingMessage =
  "Yêu cầu hủy đang chờ đối soát. Đơn chưa được hủy.";

const dateTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function OrderTime({ at }: { at: string }) {
  return <time dateTime={at}>{dateTime.format(new Date(at))}</time>;
}

export const orderLabels: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Chờ thanh toán",
  CONFIRMED: "Đã xác nhận",
  PREPARING: "Đang chuẩn bị",
  SHIPPING: "Đang giao",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
  RETURNED: "Đã nhận lại hàng",
  EXPIRED: "Hết hạn",
};

const paymentLabels: Record<PaymentStatus, string> = {
  CREATING: "Đang tạo phiên",
  PENDING: "Chưa thanh toán",
  PROCESSING: "Đang xử lý",
  SUCCEEDED: "Đã thanh toán",
  FAILED: "Thất bại",
  CANCELLED: "Đã đóng phiên",
  EXPIRED: "Phiên hết hạn",
  REFUNDED: "Đã hoàn tiền",
  REVIEW_REQUIRED: "Cần đối soát",
};

export function OrderBadges({ order }: { order: Order }) {
  return (
    <dl className="order-badges">
      <div>
        <dt>Đơn hàng</dt>
        <dd data-status={order.status}>{orderLabels[order.status]}</dd>
      </div>
      <div>
        <dt>Thanh toán</dt>
        <dd data-status={order.payment_status}>
          {order.payment_method === "cod" && order.payment_status === "PENDING"
            ? "Thanh toán khi nhận hàng"
            : paymentLabels[order.payment_status]}
        </dd>
      </div>
    </dl>
  );
}

export function OrderLoading() {
  return (
    <div role="status" aria-label="Đang tải đơn hàng" className="order-stack">
      <div className="skeleton" />
      <div className="skeleton" />
    </div>
  );
}

export function OrderLoadError({
  error,
  retry,
}: {
  error: Error;
  retry: () => void;
}) {
  const missing = error instanceof OrderError && error.code === "NOT_FOUND";
  return (
    <div className="state-panel" role="alert">
      <h2>{missing ? "Không tìm thấy đơn hàng" : "Chưa tải được đơn hàng"}</h2>
      {missing ? (
        <Link className="button subtle" to="/account/orders">
          Về danh sách đơn
        </Link>
      ) : (
        <button className="button primary" onClick={retry}>
          Thử lại
        </button>
      )}
    </div>
  );
}
