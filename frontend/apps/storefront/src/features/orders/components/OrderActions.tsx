import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { type Owner } from "../api/repository";
import { cancelAccountOrder, resumeAccountPayment } from "../api/accountApi";
import { refreshWallet } from "../../vouchers/api";
import { canResumePayment, paymentView, type Order } from "@veloaxis/domain/order-model";
import { cancelPendingMessage, OrderTime } from "./OrderInfo";
import { detailKey, listKey, useScreenSignal } from "../api/queries";
import { Reorder } from "./Reorder";

export function OrderActions({ owner, order }: { owner: Owner; order: Order }) {
  const client = useQueryClient();
  const screenSignal = useScreenSignal();
  const dialog = useRef<HTMLDialogElement>(null);
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const canPay = canResumePayment(order);
  const view = paymentView(order);
  const canCancel = order.cancel_eligible && !order.cancel_pending && view !== "review";
  const reviewing = view === "review";
  const canCheck =
    order.payment_method !== "cod" &&
    !canPay &&
    (reviewing || view === "confirming");

  async function submit(action: "pay" | "cancel") {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setFailure("");
    const key = detailKey(owner, order.id);
    try {
      if (action === "pay") {
        await resumeAccountPayment(order.id, screenSignal());
      } else {
        const updated = await cancelAccountOrder(order.id);
        // Chỉ cập nhật cache còn tồn tại, tránh khôi phục dữ liệu sau đăng xuất.
        client.setQueriesData<Order>(
          { queryKey: [...key, "api"], exact: true },
          updated,
        );
        await client.invalidateQueries({ queryKey: listKey(owner) });
        void refreshWallet(client, owner.id);
        await client.invalidateQueries({ queryKey: key });
      }
    } catch (error) {
      setFailure(
        error instanceof Error
          ? error.message
          : action === "cancel"
            ? "Chưa xác nhận được yêu cầu hủy. Vui lòng kiểm tra trạng thái đơn."
            : "Chưa mở được trang thanh toán. Vui lòng kiểm tra trạng thái đơn.",
      );
      await client.invalidateQueries({ queryKey: key });
    } finally {
      dialog.current?.close();
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      {canPay && (
        <p>
          Hạn thanh toán{" "}
          <strong>
            <OrderTime at={order.payment_deadline} />
          </strong>
        </p>
      )}
      {reviewing && (
        <p className="order-note" role="status">
          {order.cancel_pending
            ? cancelPendingMessage
            : "Khoản thanh toán đang được đối soát. Vui lòng không thanh toán lại."}
        </p>
      )}
      {failure && (
        <p role="alert" className="form-alert">
          {failure}
        </p>
      )}
      {(canPay || canCancel || canCheck || view === "expired") && (
        <div className="order-actions">
          {canPay && (
            <button
              className="button primary"
              disabled={busy}
              onClick={() => void submit("pay")}
            >
              Tiếp tục thanh toán
            </button>
          )}
          {canCheck && (
            <button
              className="button subtle"
              disabled={busy}
              onClick={() =>
                void client.invalidateQueries({
                  queryKey: detailKey(owner, order.id),
                })
              }
            >
              Kiểm tra thanh toán
            </button>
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
      <Reorder items={order.items} secondary={canPay} />
      {canCancel && (
        <dialog
          ref={dialog}
          className="order-dialog"
          aria-labelledby="cancel-title"
          aria-describedby="cancel-description"
          onCancel={(event) => {
            if (sending.current) event.preventDefault();
          }}
        >
          <h2 id="cancel-title">Hủy đơn {order.number}?</h2>
          <p id="cancel-description">
            Hệ thống sẽ kiểm tra thanh toán trước khi hủy. Bạn không thể mở lại
            đơn đã hủy.
          </p>
          <div className="order-actions">
            <button
              className="button subtle"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              Giữ đơn
            </button>
            <button
              className="button primary"
              disabled={busy}
              onClick={() => void submit("cancel")}
            >
              {busy ? "Đang gửi…" : "Xác nhận hủy"}
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
