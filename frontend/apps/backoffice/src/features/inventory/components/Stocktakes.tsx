import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loading } from "@veloaxis/ui/States";
import { CardLayout } from "../../../shared/components/CardLayout";
import { listStocktakes, type Filters } from "../api/stocktakes";
import { useStocktakeScope } from "../hooks/useStocktakes";
import { StocktakeDetail } from "./StocktakeDetail";
import { Failure, formatTime, Pager, Status, statuses } from "./StocktakeUI";
import { StocktakeForm } from "./StocktakeForm";

export function Stocktakes({selectedId, initialCode, onSelect}: {selectedId?:string; initialCode?:string; onSelect?:(id?:string)=>void} = {}) {
  const { reviewer, key } = useStocktakeScope();
  const [localSelection, setLocalSelection] = useState<string>();
  const selected=onSelect?selectedId:localSelection;
  const select=onSelect??setLocalSelection;
  const [code, setCode] = useState(initialCode??"");
  const [filters, setFilters] = useState<Filters>({
    page: 1,
    status: reviewer && !initialCode ? "PENDING" : undefined,
    stocktake_code: initialCode,
  });
  const list = useQuery({
    queryKey: [...key, "list", filters],
    queryFn: ({ signal }) => listStocktakes(filters, signal),
    enabled: !selected,
    staleTime: 0,
  });

  if (selected === "new" && !reviewer) {
    return (
      <StocktakeForm
        cancel={() => select(undefined)}
        submitted={(ticket) => {
          setCode("");
          setFilters({ page: 1 });
          select(ticket.id);
        }}
      />
    );
  }
  if (selected) {
    return <StocktakeDetail id={selected} back={() => select(undefined)} />;
  }
  const data = list.data;
  const filtered = filters.status || filters.stocktake_code || filters.page > 1;
  return (
    <CardLayout className="stocktakes">
      <div className="count-heading">
        <div>
          <h2>{reviewer ? "Danh sách phiếu" : "Phiếu kiểm kê của tôi"}</h2>
          <p>
            {reviewer
              ? "Đối chiếu số đếm của nhân viên trước khi cập nhật tồn kho."
              : "Tồn kho chỉ thay đổi sau khi quản trị viên duyệt phiếu."}
          </p>
        </div>
        {!reviewer && (
          <button className="count-primary" onClick={() => select("new")}>
            Lập phiếu kiểm kê
          </button>
        )}
      </div>
      <form
        className="count-filters"
        onSubmit={(event) => {
          event.preventDefault();
          setFilters({
            ...filters,
            page: 1,
            stocktake_code: code.trim().toUpperCase() || undefined,
          });
        }}
      >
        <label>
          Mã phiếu
          <input
            type="search"
            placeholder="PKK-000001"
            value={code}
            maxLength={23}
            pattern="[Pp][Kk][Kk]-[0-9]{6,19}"
            title="Mã PKK- và ít nhất 6 chữ số"
            onChange={(event) => {
              setCode(event.target.value);
              if (!event.target.value && filters.stocktake_code)
                setFilters({ status: filters.status, page: 1 });
            }}
          />
        </label>
        <label>
          Trạng thái
          <select
            value={filters.status ?? ""}
            onChange={(event) =>
              setFilters({
                ...filters,
                page: 1,
                status: (event.target.value || undefined) as Filters["status"],
              })
            }
          >
            <option value="">Tất cả trạng thái</option>
            {Object.entries(statuses).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit">Tìm phiếu</button>
        <button type="button" disabled={list.isFetching} onClick={() => void list.refetch()}>
          {list.isFetching ? "Đang tải…" : "Làm mới"}
        </button>
      </form>
      {list.isPending ? (
        <Loading label="Đang tải phiếu kiểm kê" />
      ) : list.isError ? (
        <Failure error={list.error} retry={() => void list.refetch()} />
      ) : (
        data && (
          <>
            {data.items.length ? (
              <div className="count-list">
                {data.items.map((ticket) => (
                  <button
                    key={ticket.id}
                    type="button"
                    className="count-ticket"
                    onClick={() => select(ticket.id)}
                    aria-label={"Xem phiếu " + ticket.stocktake_code}
                  >
                    <span>
                      <strong>{ticket.stocktake_code}</strong>
                      <small>{formatTime(ticket.submitted_at)}</small>
                    </span>
                    <span className="count-description">
                      {reviewer && (
                        <strong>
                          {ticket.submitter_name} · {ticket.submitter_code}
                        </strong>
                      )}
                      <span>{ticket.reason}</span>
                    </span>
                    <span>
                      {ticket.item_count} SKU
                      <small>
                        {ticket.changed_count
                          ? ticket.changed_count + " chênh lệch"
                          : "Khớp toàn bộ"}
                      </small>
                    </span>
                    <Status value={ticket.status} />
                  </button>
                ))}
              </div>
            ) : (
              <div className="count-empty">
                <h3>
                  {!filters.stocktake_code && filters.status === "PENDING" && filters.page === 1
                    ? "Không có phiếu chờ duyệt"
                    : filtered
                      ? "Không tìm thấy phiếu phù hợp"
                      : "Chưa có phiếu kiểm kê"}
                </h3>
                {filtered ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCode("");
                      setFilters({ page: 1 });
                    }}
                  >
                    Xem tất cả phiếu
                  </button>
                ) : (
                  <p>
                    {reviewer
                      ? "Phiếu mới sẽ xuất hiện khi nhân viên gửi số đếm."
                      : "Chọn “Lập phiếu kiểm kê” để ghi số lượng thực tế theo SKU."}
                  </p>
                )}
              </div>
            )}
            <Pager
              page={data.page}
              size={data.page_size}
              total={data.total}
              change={(page) => setFilters({ ...filters, page })}
            />
          </>
        )
      )}
    </CardLayout>
  );
}
