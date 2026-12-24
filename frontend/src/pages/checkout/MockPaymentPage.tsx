import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useLocation, useNavigate, useParams } from "react-router";
import { useAuth } from "../../features/auth/AuthContext";
import { money } from "../../features/catalog/model/catalog";
import "../../features/checkout/checkout.css";
import { simulatePayment, type Outcome } from "../../features/orders/api/localRepository";
import { getOrderRepository } from "../../features/orders/api/repository";
import { canResumePayment } from "../../features/orders/model";
import { Loading } from "../../shared/ui/States";

const outcomes: [Outcome, string][] = [
  ["success", "Thành công"],
  ["failed", "Thất bại"],
  ["cancelled", "Hủy đơn"],
  ["expired", "Hết hạn"],
  ["review", "Cần đối soát"],
  ["processing", "Đang xử lý"],
];

export function MockPaymentPage() {
  const { id = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isLoading } = useAuth();
  const order = useQuery({
    queryKey: ["orders", "mock", user?.id, id],
    queryFn: () =>
      getOrderRepository({ id: user!.id, email: user!.email ?? "" }).getOrder(id),
    enabled: Boolean(user),
    gcTime: 0,
  });
  const result = `/checkout/result/${id}`;

  if (isLoading)
    return (
      <div className="container">
        <Loading />
      </div>
    );
  if (!user)
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (order.isPending)
    return (
      <div className="container">
        <Loading />
      </div>
    );
  if (order.isError || !canResumePayment(order.data))
    return <Navigate to={result} replace />;

  function finish(outcome?: Outcome) {
    if (outcome) simulatePayment(user!.id, id, outcome);
    queryClient.removeQueries({ queryKey: ["orders"] });
    navigate(result, { replace: true });
  }

  return (
    <div className="container checkout-page">
      <section className="profile-card">
        <h1>Thanh toán mô phỏng</h1>
        <p>Trang thay cho Stripe khi chạy local. Không nhập thông tin thẻ.</p>
        <p>
          Đơn {order.data.number} · {money(order.data.total)}
        </p>
        <div className="checkout-actions">
          {outcomes.map(([outcome, label]) => (
            <button key={outcome} className="button subtle" onClick={() => finish(outcome)}>
              {label}
            </button>
          ))}
          <button className="button subtle" onClick={() => finish()}>
            Rời trang
          </button>
        </div>
      </section>
    </div>
  );
}
