import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { getOrderRepository, type Owner } from "./api/repository";
import { canResumePayment, paymentView, type Order } from "./model";
import { cancelPendingMessage, OrderTime } from "./OrderInfo";
import { detailKey, listKey, resumePayment } from "./queries";

export function OrderActions({ owner, order }: { owner: Owner; order: Order }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const dialog = useRef<HTMLDialogElement>(null);
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const canPay = canResumePayment(order);
  const canCancel = order.status === "PENDING_PAYMENT" && order.cancel_eligible && !order.cancel_pending;
  const view = paymentView(order);
  const reviewing = view === "review";
  const canCheck = !canPay && (reviewing || view === "confirming");

  async function submit(action: "pay" | "cancel") {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setFailure("");
    const key = detailKey(owner, order.id);
    try {
      if (action === "pay") {
        await resumePayment(owner, order.id, navigate);
      } else {
        const updated = await getOrderRepository(owner).cancel(order.id);
        // Chỉ cập nhật cache còn tồn tại, tránh khôi phục dữ liệu sau đăng xuất.
        client.setQueriesData<Order>({ queryKey: key, exact: true }, updated);
        client.setQueriesData<Order[]>({ queryKey: listKey(owner) }, (orders) =>
          orders?.map((item) => item.id === updated.id ? updated : item),
        );
      }
    } catch {
      setFailure(action === "cancel"
        ? "Chưa xác nhận được yêu cầu hủy. Vui lòng kiểm tra trạng thái đơn."
        : "Chưa mở được trang thanh toán. Vui lòng kiểm tra trạng thái đơn.");
      await client.invalidateQueries({ queryKey: key });
    } finally {
      dialog.current?.close();
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      {canPay && <p>Hạn thanh toán <strong><OrderTime at={order.payment_deadline} /></strong></p>}
      {reviewing && (
        <p className="order-note" role="status">
          {order.cancel_pending
            ? cancelPendingMessage
            : "Khoản thanh toán đang được đối soát. Vui lòng không thanh toán lại."}
        </p>
      )}
      {failure && <p role="alert" className="form-alert">{failure}</p>}
      {(canPay || canCancel || canCheck || view === "expired") && (
        <div className="order-actions">
          {canPay && (
            <button className="button primary" disabled={busy} onClick={() => void submit("pay")}>
              Tiếp tục thanh toán
            </button>
          )}
          {canCheck && (
            <Link className="button subtle" to={`/checkout/result/${order.id}`}>
              Kiểm tra thanh toán
            </Link>
          )}
          {view === "expired" && (
            <Link className="button primary" to={`/products/${order.items[0].product_slug}`}>
              Đặt lại
            </Link>
          )}
          {canCancel && (
            <button
              className="button subtle"
              disabled={busy}
              onClick={() => dialog.current?.showModal()}
            >
              Hủy đơn
            </button>
          )}
        </div>
      )}
      {canCancel && (
        <dialog
          ref={dialog}
          className="order-dialog"
          aria-labelledby="cancel-title"
          aria-describedby="cancel-description"
          onCancel={(event) => { if (sending.current) event.preventDefault(); }}
        >
          <h2 id="cancel-title">Hủy đơn {order.number}?</h2>
          <p id="cancel-description">
            Hệ thống sẽ kiểm tra thanh toán trước khi hủy. Bạn không thể mở lại đơn đã hủy.
          </p>
          <div className="order-actions">
            <button className="button subtle" disabled={busy} onClick={() => dialog.current?.close()}>
              Giữ đơn
            </button>
            <button className="button primary" disabled={busy} onClick={() => void submit("cancel")}>
              {busy ? "Đang gửi…" : "Xác nhận hủy"}
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
