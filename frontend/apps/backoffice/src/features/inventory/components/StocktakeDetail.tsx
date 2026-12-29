import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loading } from "@veloaxis/ui/States";
import { CardLayout } from "../../../shared/components/CardLayout";
import { getStocktake, reviewStocktake, type Review, type Stocktake } from "../api/stocktakes";
import { useStocktakeMutation, useStocktakeScope } from "../hooks/useStocktakes";
import { Delta, Failure, formatTime, Status } from "./StocktakeUI";

export function StocktakeDetail({ id, back }: { id: string; back: () => void }) {
  const { reviewer, key } = useStocktakeScope();
  const query = useQuery({
    queryKey: [...key, "detail", id],
    queryFn: ({ signal }) => getStocktake(id, signal),
    staleTime: 0,
  });
  const ticket = query.data;
  const stale = ticket?.items.some((item) => item.stale);
  return (
    <CardLayout className="stocktakes">
      <div className="count-heading">
        <button onClick={back}>Danh sách phiếu</button>
        <button disabled={query.isFetching} onClick={() => void query.refetch()}>
          Làm mới
        </button>
      </div>
      {query.isPending ? (
        <Loading label="Đang tải chi tiết phiếu" />
      ) : query.isError ? (
        <Failure error={query.error} retry={() => void query.refetch()} />
      ) : (
        ticket && (
          <>
            <div className="count-summary">
              <h2>
                {ticket.stocktake_code} <Status value={ticket.status} />
              </h2>
              <p>
                {ticket.submitter_name} · {ticket.submitter_code} ·{" "}
                {formatTime(ticket.submitted_at)}
              </p>
              <p>
                <strong>Lý do kiểm kê</strong> · {ticket.reason}
              </p>
            </div>
            <h3>
              {ticket.item_count} SKU ·{" "}
              {ticket.changed_count ? ticket.changed_count + " chênh lệch" : "Khớp toàn bộ"}
            </h3>
            {stale && (
              <p role="alert">
                Tồn kho đã thay đổi sau khi lập phiếu. Cần từ chối phiếu và kiểm đếm lại các SKU
                được đánh dấu.
              </p>
            )}
            <div className="count-lines">
              {ticket.items.map((item) => (
                <div className="count-line" key={item.variant_id}>
                  <div>
                    <strong>{item.sku}</strong>
                    <p>{item.product_name}</p>
                    {item.stale && <strong className="count-difference">Cần đếm lại</strong>}
                    {item.movement_code && <small>Biến động {item.movement_code}</small>}
                  </div>
                  <dl>
                    <div>
                      <dt>Tồn khi lập</dt>
                      <dd>{item.on_hand}</dd>
                    </div>
                    <div>
                      <dt>Đang giữ</dt>
                      <dd>{item.reserved}</dd>
                    </div>
                    <div>
                      <dt>Thực đếm</dt>
                      <dd>{item.counted_on_hand}</dd>
                    </div>
                    <div>
                      <dt>Chênh lệch</dt>
                      <dd>
                        <Delta value={item.delta_on_hand} />
                      </dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
            {ticket.status === "PENDING" ? (
              reviewer ? (
                <ReviewForm ticket={ticket} stale={Boolean(stale)} />
              ) : (
                <p role="status">Đã gửi phiếu. Tồn kho chưa thay đổi.</p>
              )
            ) : (
              <div role="status" className="count-decision">
                <strong>
                  {ticket.status === "APPROVED"
                    ? ticket.changed_count
                      ? "Đã cập nhật tồn kho cho " + ticket.changed_count + " SKU."
                      : "Số đếm khớp, không điều chỉnh tồn kho."
                    : "Phiếu bị từ chối. Tồn kho không thay đổi."}
                </strong>
                <p>
                  {ticket.reviewer_name} · {ticket.reviewer_code}{" "}
                  {ticket.reviewed_at && "· " + formatTime(ticket.reviewed_at)}
                </p>
                {ticket.review_note && <p>{ticket.review_note}</p>}
              </div>
            )}
          </>
        )
      )}
    </CardLayout>
  );
}

function ReviewForm({ ticket, stale }: { ticket: Stocktake; stale: boolean }) {
  const [decision, setDecision] = useState<Review["decision"]>();
  const [note, setNote] = useState("");
  const action = useStocktakeMutation((body: Review) => reviewStocktake(ticket.id, body));
  const reject = decision === "REJECT";
  const reason = note.trim();
  const valid = reason.length >= 3 || (!reject && note === "");
  return (
    <form
      className="count-review"
      onSubmit={(event) => {
        event.preventDefault();
        if (!decision || !valid || (stale && !reject) || action.isPending) return;
        action.mutate({ decision, note: reason || null });
      }}
    >
      <fieldset disabled={action.isPending}>
        <legend>Quyết định xử lý</legend>
        <div className="count-actions">
          <button
            type="button"
            aria-pressed={!stale && decision === "APPROVE"}
            disabled={stale}
            onClick={() => {
              action.reset();
              setDecision("APPROVE");
            }}
          >
            Duyệt phiếu
          </button>
          <button
            type="button"
            aria-pressed={reject}
            onClick={() => {
              action.reset();
              setDecision("REJECT");
            }}
          >
            Từ chối
          </button>
        </div>
        {decision && (reject || !stale) && (
          <>
            <label>
              {reject ? "Lý do từ chối" : "Ghi chú (không bắt buộc)"}
              <input
                required={reject}
                minLength={3}
                maxLength={200}
                value={note}
                placeholder={
                  reject ? "Nêu lý do để nhân viên kiểm tra lại" : "Ghi chú cho nhân viên"
                }
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
            <p>
              {!valid && note
                ? "Cần ít nhất 3 ký tự."
                : reject
                  ? "Từ chối sẽ giữ nguyên tồn kho."
                  : ticket.changed_count
                    ? "Duyệt sẽ cập nhật " +
                      ticket.changed_count +
                      " SKU theo số đếm và giữ nguyên hàng đã đặt."
                    : "Toàn bộ số đếm đều khớp. Duyệt phiếu sẽ không phát sinh biến động."}
            </p>
            <button
              className={reject ? "count-danger" : "count-primary"}
              type="submit"
              disabled={!valid}
            >
              {action.isPending ? "Đang xử lý…" : reject ? "Xác nhận từ chối" : "Xác nhận duyệt"}
            </button>
          </>
        )}
        {action.isError && (reject || !stale) && <Failure error={action.error} />}
      </fieldset>
    </form>
  );
}
