import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ApiError } from "@veloaxis/api-client";
import { Loading } from "@veloaxis/ui/States";
import { CardLayout } from "../../../shared/components/CardLayout";
import { findStock, submitStocktake, type StockRow, type Stocktake } from "../api/stocktakes";
import { useStocktakeMutation, useStocktakeScope } from "../hooks/useStocktakes";
import { Delta, Failure, Pager } from "./StocktakeUI";

type Entry = { stock: StockRow; count: string };

function validation({ stock, count }: Entry) {
  if (!count) return "Chưa nhập số đếm";
  const value = Number(count);
  if (!Number.isInteger(value) || value < 0 || value > 2147483647)
    return "Cần số nguyên từ 0 đến 2.147.483.647";
  if (value < stock.reserved) return "Thấp hơn lượng đang giữ. Hãy báo chênh lệch kho.";
  if (Math.abs(value - stock.on_hand) > 100000) return "Chênh lệch tối đa 100.000";
  return "";
}

function staleVariants(error: Error | null): string[] {
  if (!(error instanceof ApiError) || error.code !== "STOCKTAKE_STALE") return [];
  const details = error.details as { variant_ids?: unknown } | undefined;
  return Array.isArray(details?.variant_ids) ? details.variant_ids : [];
}

export function StocktakeForm({
  cancel,
  submitted,
}: {
  cancel: () => void;
  submitted: (result: Stocktake) => void;
}) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [reason, setReason] = useState("");
  const [discard, setDiscard] = useState(false);
  const [requestKey] = useState(() => crypto.randomUUID());
  const action = useStocktakeMutation(submitStocktake, submitted);
  const stale = staleVariants(action.error);
  const valid =
    entries.length > 0 &&
    reason.trim().length >= 3 &&
    entries.every((row) => !validation(row) && !stale.includes(row.stock.variant_id));

  function remove(stock: StockRow) {
    const remaining = entries.filter((item) => item.stock.variant_id !== stock.variant_id);
    setEntries(remaining);
    if (!remaining.some((item) => stale.includes(item.stock.variant_id))) action.reset();
  }

  return (
    <CardLayout className="stocktakes">
      <div className="count-heading">
        <div>
          <h2>Lập phiếu kiểm kê</h2>
          <p>Đếm toàn bộ hàng thực tế, bao gồm cả hàng đang giữ cho đơn.</p>
        </div>
        <button
          disabled={action.isPending}
          onClick={() => (entries.length || reason ? setDiscard(true) : cancel())}
        >
          Hủy lập phiếu
        </button>
      </div>
      {discard && (
        <div className="count-discard" role="alert">
          Hủy phiếu sẽ xóa số đếm vừa nhập.
          <button onClick={() => setDiscard(false)}>Tiếp tục nhập</button>
          <button onClick={cancel}>Bỏ phiếu</button>
        </div>
      )}
      <div className="count-draft">
        <StockPicker
          entries={entries}
          disabled={action.isPending || discard}
          add={(stock) => setEntries([...entries, { stock, count: "" }])}
        />
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!valid || action.isPending || discard) return;
            action.mutate({
              reason: reason.trim(),
              idempotency_key: requestKey,
              items: entries.map(({ stock, count }) => ({
                variant_id: stock.variant_id,
                expected_version: stock.version,
                counted_on_hand: Number(count),
              })),
            });
          }}
        >
          <fieldset disabled={action.isPending || discard}>
            <legend>Số đếm thực tế · {entries.length}/100 SKU</legend>
            {!entries.length && (
              <p className="count-placeholder">Chọn SKU cần kiểm kê để nhập số đếm.</p>
            )}
            {entries.map((entry) => {
              const { stock, count } = entry;
              const id = stock.variant_id;
              const warning = stale.includes(id)
                ? "Tồn đã đổi. Bỏ dòng này, chọn lại SKU và đếm lại."
                : validation(entry);
              return (
                <div key={id} className="count-entry">
                  <div>
                    <strong>{stock.sku}</strong>
                    <p>{stock.product_name}</p>
                    <small>
                      Tồn {stock.on_hand} · Giữ {stock.reserved}
                    </small>
                  </div>
                  <label>
                    Thực đếm
                    <input
                      type="number"
                      inputMode="numeric"
                      required
                      min={stock.reserved}
                      step={1}
                      max={2147483647}
                      aria-label={"Số đếm " + stock.sku}
                      value={count}
                      aria-invalid={Boolean(warning && count)}
                      onChange={(event) =>
                        setEntries(
                          entries.map((row) =>
                            row === entry ? { stock, count: event.target.value } : row,
                          ),
                        )
                      }
                    />
                  </label>
                  <button
                    type="button"
                    aria-label={"Bỏ " + stock.sku}
                    onClick={() => remove(stock)}
                  >
                    Bỏ
                  </button>
                  <div className="count-feedback" aria-live="polite">
                    {warning ? (
                      <span className={count ? "count-difference" : ""}>{warning}</span>
                    ) : (
                      <>
                        Chênh lệch <Delta value={Number(count) - stock.on_hand} />
                      </>
                    )}
                  </div>
                </div>
              );
            })}
            <label>
              Lý do kiểm kê
              <input
                type="text"
                required
                minLength={3}
                maxLength={200}
                value={reason}
                placeholder="Ví dụ, kiểm kê cuối ca"
                onChange={(event) => setReason(event.target.value)}
              />
            </label>
            {reason && reason.trim().length < 3 && (
              <p role="alert">Nhập lý do dài ít nhất 3 ký tự.</p>
            )}
            {action.isError && !stale.length && <Failure error={action.error} />}
            <div className="count-send">
              <p>Gửi phiếu chưa làm thay đổi tồn kho.</p>
              <button className="count-primary" type="submit" disabled={!valid}>
                {action.isPending ? "Đang gửi…" : "Gửi phiếu kiểm kê"}
              </button>
            </div>
          </fieldset>
        </form>
      </div>
    </CardLayout>
  );
}

function StockPicker({
  entries,
  disabled,
  add,
}: {
  entries: Entry[];
  disabled: boolean;
  add: (stock: StockRow) => void;
}) {
  const { key } = useStocktakeScope();
  const [term, setTerm] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: [...key, "stock", search, page],
    queryFn: ({ signal }) => findStock(search, page, signal),
    staleTime: 0,
  });
  return (
    <div className="count-picker">
      <form
        className="count-filters"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setSearch(term.trim());
          if (term.trim() === search && page === 1) void query.refetch();
        }}
      >
        <label>
          Tìm sản phẩm
          <input
            type="search"
            value={term}
            placeholder="Tên, SKU, mã vạch"
            maxLength={200}
            onChange={(event) => {
              setTerm(event.target.value);
              if (!event.target.value) {
                setPage(1);
                setSearch("");
              }
            }}
          />
        </label>
        <button>Tìm</button>
      </form>
      {query.isPending ? (
        <Loading label="Đang tải SKU" />
      ) : query.isError ? (
        <Failure error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          {!query.data.items.length && <p>Không có SKU phù hợp. Hãy thử tên hoặc mã khác.</p>}
          <div className="count-options" key={search + "/" + page}>
            {query.data.items.map((stock) => {
              const chosen = entries.some((entry) => entry.stock.variant_id === stock.variant_id);
              return (
                <div key={stock.variant_id} className="count-choice">
                  <div>
                    <strong>{stock.sku}</strong>
                    <p>{stock.product_name}</p>
                    <small>
                      Tồn {stock.on_hand} · Giữ {stock.reserved}
                    </small>
                  </div>
                  <button
                    type="button"
                    aria-label={(chosen ? "Đã chọn " : "Chọn ") + stock.sku}
                    disabled={disabled || query.isFetching || chosen || entries.length >= 100}
                    onClick={() => add(stock)}
                  >
                    {chosen ? "Đã chọn" : "Chọn"}
                  </button>
                </div>
              );
            })}
          </div>
          <Pager total={query.data.total} page={page} size={8} change={setPage} />
        </>
      )}
    </div>
  );
}
