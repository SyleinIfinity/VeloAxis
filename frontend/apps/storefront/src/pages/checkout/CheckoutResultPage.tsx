import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router";
import type { UserMe } from "../../features/auth/api";
import { useAuth } from "../../features/auth/AuthContext";
import { OrderTotals } from "../../features/checkout/OrderTotals";
import { money } from "@veloaxis/domain/catalog";
import "../../features/checkout/checkout.css";
import { forgetOrderKey } from "../../features/checkout/checkoutForm";
import { canResumePayment, OrderError, paymentView, type PaymentView } from "@veloaxis/domain/order-model";
import {
  cancelPendingMessage,
  OrderLoading,
  Reorder,
  resumePayment,
  useOrder,
  usePageRestore,
  useScreenSignal,
} from "../../features/orders";

const maxChecks = 5;
const copy: Record<PaymentView, [string, string]> = {
  success: ["Thanh toán thành công", "Đơn hàng đã được xác nhận."],
  placed: ["Đặt hàng thành công", "Trả tiền mặt cho người giao hàng khi nhận hàng."],
  failed: ["Thanh toán thất bại", "Đơn chưa được thanh toán."],
  returned: ["Đã trả hàng", "Kho đã nhận lại hàng. Khoản hoàn tiền chỉ tính khi được xác nhận."],
  refunded: ["Đã hoàn tiền", "Stripe đã xác nhận hoàn tiền cho đơn này."],
  cancelled: ["Đơn đã hủy", "Đơn này không còn thanh toán được."],
  expired: ["Đơn đã hết hạn", "Hãy đặt lại theo giá và tồn kho hiện tại."],
  review: ["Cần đối soát", "Chúng tôi đang kiểm tra khoản thanh toán. Vui lòng không thanh toán lại."],
  confirming: ["Đang xác nhận thanh toán", "Chưa có kết quả cuối cùng."],
};

export function CheckoutResultPage() {
  const { id = "" } = useParams();
  const location = useLocation();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    document.title = "Kết quả thanh toán | VeloAxis";
  }, []);

  if (isLoading)
    return (
      <div className="container">
        <OrderLoading />
      </div>
    );
  if (!user)
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  // Đổi đơn hoặc đổi tài khoản thì bắt đầu lại lượt tự kiểm tra.
  return <Result key={`${user.id}:${id}`} id={id} profile={user} />;
}

function Result({ id, profile }: { id: string; profile: UserMe }) {
  const navigate = useNavigate();
  const screenSignal = useScreenSignal();
  const owner = { id: profile.id, email: profile.email ?? "" };
  const query = useOrder(owner, id);
  const [checks, setChecks] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  usePageRestore(() => setBusy(false));
  const view = query.data && paymentView(query.data);
  const { refetch } = query;

  useEffect(() => {
    if (view !== "confirming" || checks >= maxChecks) return;
    const timer = setTimeout(() => {
      void refetch();
      setChecks(checks + 1);
    }, 3000);
    return () => clearTimeout(timer);
  }, [view, checks, refetch]);

  useEffect(() => {
    if (view === "success" || view === "placed" || view === "cancelled" || view === "expired" || view === "returned" || view === "refunded")
      forgetOrderKey(id);
  }, [view, id]);

  if (query.isPending)
    return (
      <div className="container">
        <OrderLoading />
      </div>
    );
  if (query.isError && !query.data) {
    const missing = query.error instanceof OrderError;
    return (
      <div className="state-panel" role="alert">
        <h1>{missing ? "Không tìm thấy đơn" : "Chưa tải được đơn"}</h1>
        {!missing && (
          <>
            <p>Mã yêu cầu: {id}</p>
            <button className="button primary" onClick={() => void refetch()}>
              Thử lại
            </button>
          </>
        )}
        <Link className="button subtle" to="/account/orders">
          Đơn hàng của tôi
        </Link>
      </div>
    );
  }

  const order = query.data!;
  const [heading, message] = copy[view!];
  const canPay = canResumePayment(order);

  async function payAgain() {
    setBusy(true);
    setFailure("");
    try {
      await resumePayment(owner, id, navigate, undefined, screenSignal());
    } catch (error) {
      setFailure(error instanceof Error && error.message ? error.message : "Chưa mở được trang thanh toán.");
      void refetch();
      setBusy(false);
    }
  }

  return (
    <div className="container checkout-page">
      <section className="profile-card" aria-live="polite">
        <h1>{heading}</h1>
        <p>{order.cancel_pending ? cancelPendingMessage : message}</p>
        <dl className="order-totals">
          <div>
            <dt>Mã đơn</dt>
            <dd>{order.number}</dd>
          </div>
          {order.discount_amount ? (
            <OrderTotals quote={order} totalClass="order-total" totalLabel="Tổng tiền" />
          ) : (
            <div className="order-total">
              <dt>Tổng tiền</dt>
              <dd>{money(order.total)}</dd>
            </div>
          )}
        </dl>
        {view === "confirming" && checks >= maxChecks && (
          <p role="status">Đã dừng tự kiểm tra. Bạn có thể kiểm tra lại hoặc mở chi tiết đơn.</p>
        )}
        {failure && (
          <p className="form-alert" role="alert">
            {failure}
          </p>
        )}
        <div className="checkout-actions">
          {canPay && (
            <button className="button primary" disabled={busy} onClick={() => void payAgain()}>
              Thanh toán lại
            </button>
          )}
          {view === "expired" && <Reorder items={order.items} />}
          {view === "confirming" && (
            <button className="button subtle" onClick={() => void refetch()}>
              Kiểm tra lại
            </button>
          )}
          <Link className="button subtle" to={`/account/orders/${order.id}`}>
            Chi tiết đơn
          </Link>
        </div>
      </section>
    </div>
  );
}
