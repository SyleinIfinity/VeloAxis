import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router";
import { useLocalAccount, type LocalProfile } from "../../features/auth/LocalAccount";
import { money } from "../../features/catalog/model/catalog";
import "../../features/checkout/checkout.css";
import { forgetOrderKey } from "../../features/checkout/checkoutForm";
import { getOrderRepository, isLocalOrders } from "../../features/orders/api/repository";
import { OrderError, paymentView, type PaymentView } from "../../features/orders/model";
import { Loading } from "../../shared/ui/States";

const maxChecks = 5;
const copy: Record<PaymentView, [string, string]> = {
  success: ["Thanh toán thành công", "Đơn hàng đã được xác nhận."],
  failed: ["Thanh toán thất bại", "Đơn chưa được thanh toán."],
  cancelled: ["Đơn đã hủy", "Đơn này không còn thanh toán được."],
  expired: ["Đơn đã hết hạn", "Hãy đặt lại theo giá và tồn kho hiện tại."],
  review: ["Cần đối soát", "Chúng tôi đang kiểm tra khoản thanh toán. Vui lòng không thanh toán lại."],
  confirming: ["Đang xác nhận thanh toán", "Chưa có kết quả cuối cùng."],
};

export function CheckoutResultPage() {
  const { id = "" } = useParams();
  const location = useLocation();
  const { profile } = useLocalAccount();

  useEffect(() => {
    document.title = "Kết quả thanh toán | VeloAxis";
  }, []);

  if (!isLocalOrders)
    return (
      <div className="state-panel" role="alert">
        <h1>Chưa tải được đơn</h1>
        <p>Dịch vụ đơn hàng chưa được kết nối.</p>
      </div>
    );
  if (!profile)
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return <Result key={id} id={id} profile={profile} />;
}

function Result({ id, profile }: { id: string; profile: LocalProfile }) {
  const navigate = useNavigate();
  const repository = getOrderRepository({ id: profile.id, email: profile.email });
  const query = useQuery({
    queryKey: ["orders", "detail", profile.id, id],
    queryFn: () => repository.getOrder(id),
    staleTime: 0,
  });
  const [checks, setChecks] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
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
    if (view === "success" || view === "cancelled" || view === "expired")
      forgetOrderKey(id);
  }, [view, id]);

  if (query.isPending)
    return (
      <div className="container">
        <Loading />
      </div>
    );
  if (query.isError)
    return (
      <div className="state-panel" role="alert">
        <h1>
          {query.error instanceof OrderError ? "Không tìm thấy đơn" : "Chưa tải được đơn"}
        </h1>
        <button className="button primary" onClick={() => void refetch()}>
          Thử lại
        </button>
      </div>
    );

  const order = query.data;
  const [heading, message] = copy[view!];
  const canPay =
    order.checkout_eligible && (view === "failed" || view === "confirming");

  async function payAgain() {
    setBusy(true);
    setFailure("");
    try {
      const session = await repository.startCheckout(id);
      if (!session.checkout_url) throw new OrderError("REDIRECT_FAILED");
      if (session.checkout_url.startsWith("/")) navigate(session.checkout_url);
      else window.location.assign(session.checkout_url);
    } catch {
      setFailure("Chưa mở được trang thanh toán.");
      void refetch();
      setBusy(false);
    }
  }

  return (
    <div className="container checkout-page">
      <section className="profile-card" aria-live="polite">
        <h1>{heading}</h1>
        <p>{message}</p>
        <dl className="order-totals">
          <div>
            <dt>Mã đơn</dt>
            <dd>{order.number}</dd>
          </div>
          <div className="order-total">
            <dt>Tổng tiền</dt>
            <dd>{money(order.total)}</dd>
          </div>
        </dl>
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
          {view === "expired" && (
            <Link
              className="button primary"
              to={`/products/${order.items[0].product_slug}`}
            >
              Đặt lại
            </Link>
          )}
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
