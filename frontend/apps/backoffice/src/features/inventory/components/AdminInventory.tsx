import { useState } from "react";
import { Link, useLocation } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, mutationHeaders as headers } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";
import {
  AdminMasterDetail,
  Pagination,
  useAdminList,
  useDebouncedSearch,
} from "../../admin/components/AdminMasterDetail";
import {
  LiveError,
  LiveLoading,
  liveResult,
} from "../../admin/components/AdminLiveUI";
import {
  Field,
  SaveForm,
  formText,
  responseData,
} from "../../admin/catalog/adminCatalog";
import { validStockDelta } from "../../admin/catalog/catalogPolicy";
import { formatDate } from "../../admin/components/AdminUI";

type Row = components["schemas"]["StaffInventoryDTO"];
type CountPreview = components["schemas"]["StockCountPreviewDTO"];
const size = 20;
const stockStatuses = {
  OUT_OF_STOCK: "Hết hàng",
  LOW_STOCK: "Sắp hết",
  IN_STOCK: "Còn hàng",
} as const;
function CountAdjustment({ row, back }: { row: Row; back: () => void }) {
  const cache = useQueryClient();
  const [mode, setMode] = useState<"delta" | "count">("delta");
  const [count, setCount] = useState("");
  const [delta, setDelta] = useState("");
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [saved, setSaved] = useState("");
  const validCount =
    count.trim() !== "" &&
    Number.isSafeInteger(Number(count)) &&
    Number(count) >= 0 &&
    Number(count) <= 2147483647;
  const preview = useQuery({
    queryKey: ["admin-inventory", "count-preview", row.variant_id, count],
    enabled: mode === "count" && validCount,
    queryFn: ({ signal }) =>
      responseData(
        api.GET("/api/v1/staff/inventory/{variant_id}/count-preview", {
          signal,
          params: {
            path: { variant_id: row.variant_id },
            query: { counted_on_hand: Number(count) },
          },
        }),
      ),
    staleTime: 0,
  });
  const p: CountPreview | undefined = preview.data;
  const change = mode === "count" ? p?.delta_on_hand : Number(delta);
  const valid =
    mode === "count"
      ? validCount &&
        !!p &&
        p.counted_on_hand === Number(count) &&
        p.can_adjust &&
        p.delta_on_hand !== 0 &&
        !preview.isFetching &&
        !preview.isError
      : delta.trim() !== "" &&
        validStockDelta(row.on_hand, row.reserved, Number(delta));
  const after =
    mode === "count" ? p?.counted_on_hand : row.on_hand + Number(delta);
  async function save(form: FormData) {
    const reason = formText(form, "reason");
    if (!valid || change === undefined || !reason)
      throw new Error("Kiểm tra chênh lệch, lượng giữ và lý do.");
    const result = await responseData(
      api.POST("/api/v1/admin/variants/{id}/stock-adjustments", {
        headers,
        params: { path: { id: row.variant_id } },
        body: {
          delta_on_hand: change,
          reason,
          idempotency_key: key,
          ...(mode === "count" && p
            ? {
                counted_on_hand: p.counted_on_hand,
                expected_version: p.expected_version,
              }
            : {}),
        },
      }),
    );
    setSaved(
      result.movement_code
        ? "Đã lưu " + result.movement_code
        : "Đã ghi điều chỉnh.",
    );
    setKey(crypto.randomUUID());
    setCount("");
    setDelta("");
    void cache.invalidateQueries({ queryKey: ["admin-inventory"] });
  }
  return (
    <section className="admin-card">
      <h2>Điều chỉnh kho · {row.sku}</h2>
      <p>
        Chỉ điều chỉnh tồn thực, không thay đổi giá hay tự nhả hàng đang giữ.
      </p>
      {saved && <p role="status">{saved}</p>}
      <SaveForm
        save={save}
        label="Ghi điều chỉnh"
        onClose={back}
        disabled={!valid}
        confirm={() =>
          "Xác nhận " +
          row.sku +
          ": tồn thực " +
          (mode === "count" ? p?.on_hand : row.on_hand) +
          " → " +
          after +
          "; chênh " +
          change +
          "; đang giữ " +
          (mode === "count" ? p?.reserved : row.reserved) +
          "?"
        }
      >
        <Field label="Cách điều chỉnh">
          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as "delta" | "count");
              setSaved("");
            }}
          >
            <option value="delta">Tăng / giảm số lượng</option>
            <option value="count">Theo số đếm thực tế</option>
          </select>
        </Field>
        {mode === "delta" ? (
          <Field label="Chênh lệch (+/-)">
            <input
              type="number"
              step={1}
              value={delta}
              onChange={(e) => setDelta(e.target.value)}
              required
            />
          </Field>
        ) : (
          <>
            <Field label="Số đếm thực tế">
              <input
                type="number"
                min={0}
                max={2147483647}
                step={1}
                value={count}
                onChange={(e) => setCount(e.target.value)}
                required
              />
            </Field>
            {validCount &&
              (preview.isFetching ? (
                <LiveLoading label="Đang đối chiếu số đếm…" />
              ) : preview.isError ? (
                <LiveError
                  error={preview.error}
                  retry={() => void preview.refetch()}
                />
              ) : (
                p && (
                  <div className="catalog-note">
                    <p>
                      Tồn trước {p.on_hand} · Đang giữ {p.reserved}
                    </p>
                    <p>
                      Số đếm {p.counted_on_hand} · Chênh lệch {p.delta_on_hand}
                    </p>
                    {!p.can_adjust && (
                      <strong>
                        Không thể điều chỉnh với lượng giữ hiện tại.
                      </strong>
                    )}
                  </div>
                )
              ))}
          </>
        )}
        {mode === "delta" && delta && (
          <p>
            Trước {row.on_hand} → Sau {after} · Đang giữ {row.reserved}
          </p>
        )}
        {!valid && (
          <p>
            Chênh lệch phải khác 0, là số nguyên và không làm tồn thực thấp hơn
            lượng đang giữ.
          </p>
        )}
        <Field label="Lý do">
          <textarea name="reason" required maxLength={255} />
        </Field>
      </SaveForm>
    </section>
  );
}
function ReservationList({ row }: { row: Row }) {
  const [page, setPage] = useState(1);
  const location = useLocation();
  const reservations = useQuery({
    queryKey: ["admin-inventory", "reservations", row.variant_id, page],
    queryFn: ({ signal }) =>
      responseData(
        api.GET("/api/v1/staff/inventory/{variant_id}/reservations", {
          signal,
          params: {
            path: { variant_id: row.variant_id },
            query: { page, page_size: size },
          },
        }),
      ),
  });
  return (
    <section className="admin-card">
      <h2>Đơn đang giữ hàng</h2>
      {reservations.isPending ? (
        <LiveLoading />
      ) : reservations.isError ? (
        <LiveError
          error={reservations.error}
          retry={() => void reservations.refetch()}
        />
      ) : (
        <>
          {reservations.data.items.length ? (
            reservations.data.items.map((r) => (
              <div className="catalog-movement" key={r.order_id}>
                <Link
                  to={"/admin/orders/" + encodeURIComponent(r.order_id)}
                  state={{ fromInventory: location.pathname + location.search }}
                >
                  {r.order_code}
                </Link>
                <span>{r.quantity} sản phẩm</span>
                <small>
                  Giữ lúc {formatDate(r.reserved_at)} · Hết hạn{" "}
                  {formatDate(r.expires_at)}
                </small>
              </div>
            ))
          ) : (
            <p>Không có đơn đang giữ SKU này.</p>
          )}
          <Pagination
            page={page}
            pageSize={size}
            total={reservations.data.total}
            onPage={setPage}
          />
        </>
      )}
    </section>
  );
}

export function InventoryStock({
  selectedId,
  linkSku,
  onSelect,
}: {
  selectedId?: string | null;
  linkSku?: string | null;
  onSelect: (row?: Row) => void;
}) {
  const { state, update } = useAdminList("inventory-stock");
  const [adjust, setAdjust] = useState(false);
  const q = useDebouncedSearch(state.q);
  const filter = state.status;
  const page = state.page;
  const threshold = state.threshold ?? 3;
  const list = useQuery({
    queryKey: ["admin-inventory", "stock", q, filter, page, threshold],
    queryFn: async ({ signal }) => {
      const result = await api.GET("/api/v1/staff/inventory", {
        signal,
        params: {
          query: {
            q,
            page,
            page_size: size,
            stock_status: (filter as keyof typeof stockStatuses) || undefined,
            threshold,
          },
        },
      });
      const items = liveResult(result, "Không tải được kho.");
      const total = Number(
        result.response.headers.get("X-Total-Count") ?? items.length,
      );
      return { items, total };
    },
  });
  const visibleRow = list.data?.items.find((x) => x.variant_id === selectedId);
  const selected = useQuery({
    queryKey: ["admin-inventory", "selected", selectedId, linkSku],
    enabled: !!selectedId && !!linkSku && !visibleRow,
    queryFn: async ({ signal }) => {
      const result = await api.GET("/api/v1/staff/inventory", {
        signal,
        params: { query: { q: linkSku!, page: 1, page_size: 100 } },
      });
      return (
        liveResult(result, "Không tải được SKU đã chọn.").find(
          (x) => x.variant_id === selectedId,
        ) ?? null
      );
    },
  });
  const row = visibleRow ?? selected.data;
  function choose(next?: Row) {
    setAdjust(false);
    onSelect(next);
  }
  function filterChange(patch: Parameters<typeof update>[0]) {
    if (selectedId) choose();
    update({ ...patch, page: 1, scroll: 0 });
  }
  return (
    <AdminMasterDetail
      listLabel="Danh sách tồn kho"
      detailLabel="Chi tiết tồn kho"
      detailOpen={!!selectedId}
      listReady={list.isSuccess}
      scroll={state.scroll}
      onScroll={(scroll) => update({ scroll })}
      list={
        <>
          <Field label="Tìm SKU, mã vạch hoặc tên">
            <input
              type="search"
              value={state.q}
              onChange={(e) => filterChange({ q: e.target.value })}
            />
          </Field>
          <div className="catalog-filter-grid">
            <Field label="Trạng thái tồn">
              <select
                value={filter}
                onChange={(e) => filterChange({ status: e.target.value })}
              >
                <option value="">Tất cả</option>
                {Object.entries(stockStatuses).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Ngưỡng sắp hết">
              <input
                type="number"
                min={1}
                step={1}
                value={threshold}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isSafeInteger(n) && n > 0 && n <= 2147483647)
                    filterChange({ threshold: n });
                }}
              />
            </Field>
          </div>
          {list.isPending ? (
            <LiveLoading />
          ) : list.isError ? (
            <LiveError error={list.error} retry={() => void list.refetch()} />
          ) : (
            <>
              {list.data.items.length ? (
                list.data.items.map((item) => (
                  <button
                    type="button"
                    key={item.variant_id}
                    className={
                      "catalog-list-row stock" +
                      (selectedId === item.variant_id ? " selected" : "")
                    }
                    onClick={() => choose(item)}
                  >
                    <div>
                      <strong>{item.sku}</strong>
                      <small>
                        {item.product_name} · {item.product_code}
                      </small>
                      <span>
                        Tồn {item.on_hand} · Giữ {item.reserved} · Khả dụng{" "}
                        {item.available}
                      </span>
                    </div>
                  </button>
                ))
              ) : (
                <p>
                  {q || filter
                    ? "Không có SKU phù hợp."
                    : "Chưa có bản ghi tồn."}
                </p>
              )}
              <Pagination
                page={page}
                pageSize={size}
                total={list.data.total}
                onPage={(next) => {
                  if (selectedId) choose();
                  update({ page: next, scroll: 0 });
                }}
              />
            </>
          )}
        </>
      }
      detail={
        !selectedId ? (
          <div className="admin-card admin-live-empty">
            <h2>Chọn SKU</h2>
            <p>Xem tồn thực, hàng đang giữ và điều chỉnh.</p>
          </div>
        ) : list.isPending ||
          (!visibleRow && !!linkSku && selected.isPending) ? (
          <LiveLoading />
        ) : list.isError ? (
          <LiveError error={list.error} retry={() => void list.refetch()} />
        ) : selected.isError ? (
          <LiveError
            error={selected.error}
            retry={() => void selected.refetch()}
          />
        ) : row ? (
          <div key={row.variant_id}>
            <div className="admin-live-detail-nav">
              <button
                type="button"
                className="admin-button"
                onClick={() => choose()}
              >
                ← Danh sách kho
              </button>
            </div>
            <section className="admin-card">
              <div className="catalog-between">
                <div>
                  <h2>{row.sku}</h2>
                  <p>
                    {row.product_name} · {row.product_code}
                  </p>
                </div>
                <Link
                  className="admin-button"
                  to={"/admin/products/" + encodeURIComponent(row.product_id)}
                >
                  Sản phẩm
                </Link>
              </div>
              <div className="catalog-stock-metrics">
                <div>
                  <small>Tồn thực</small>
                  <strong>{row.on_hand}</strong>
                </div>
                <div>
                  <small>Đang giữ</small>
                  <strong>{row.reserved}</strong>
                </div>
                <div>
                  <small>Khả dụng</small>
                  <strong>{row.available}</strong>
                </div>
              </div>
              <button
                type="button"
                className="admin-button primary"
                onClick={() => setAdjust(true)}
              >
                Điều chỉnh tồn
              </button>
            </section>
            {adjust && (
              <CountAdjustment
                key={row.variant_id}
                row={row}
                back={() => setAdjust(false)}
              />
            )}
            <ReservationList key={row.variant_id} row={row} />
          </div>
        ) : (
          <div className="admin-card">
            <p role="alert">
              Không tìm thấy bản ghi tồn cho SKU đã chọn. Xóa bộ lọc và kiểm tra
              lại.
            </p>
            <button
              type="button"
              className="admin-button"
              onClick={() => choose()}
            >
              Quay về kho
            </button>
          </div>
        )
      }
    />
  );
}

const kinds = {
  IMPORT: "Nhập",
  ADJUST: "Điều chỉnh",
  RESERVE: "Giữ hàng",
  RELEASE: "Nhả hàng",
  CONSUME: "Xuất",
} as const;
type Filters = {
  movement_code?: string;
  stocktake_code?: string;
  order_code?: string;
  sku?: string;
  kind?: keyof typeof kinds;
  from?: string;
  to?: string;
  page: number;
};
function vietnamTime(s: string) {
  return s ? s + ":00+07:00" : undefined;
}
export function Movements() {
  const [filters, setFilters] = useState<Filters>({ page: 1 });
  const result = useQuery({
    queryKey: ["admin-inventory", "movements", filters],
    queryFn: ({ signal }) =>
      responseData(
        api.GET("/api/v1/admin/inventory/movements", {
          signal,
          params: { query: { ...filters, page_size: size } },
        }),
      ),
  });
  return (
    <section className="admin-card">
      <h2>Biến động tồn kho</h2>
      <form
        className="catalog-admin-fields"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          setFilters({
            page: 1,
            movement_code: formText(form, "movement") || undefined,
            stocktake_code: formText(form, "stocktake") || undefined,
            order_code: formText(form, "order") || undefined,
            sku: formText(form, "sku") || undefined,
            kind: (formText(form, "kind") as Filters["kind"]) || undefined,
            from: vietnamTime(formText(form, "from")),
            to: vietnamTime(formText(form, "to")),
          });
        }}
      >
        <div className="catalog-filter-grid">
          <Field label="Mã biến động">
            <input
              name="movement"
              placeholder="BDK-000001"
              pattern="[Bb][Dd][Kk]-[0-9]{6,19}"
            />
          </Field>
          <Field label="Mã phiếu">
            <input
              name="stocktake"
              placeholder="PKK-000001"
              pattern="[Pp][Kk][Kk]-[0-9]{6,19}"
            />
          </Field>
          <Field label="Mã đơn">
            <input
              name="order"
              placeholder="VA-000001"
              pattern="[Vv][Aa]-[0-9]{6,19}"
            />
          </Field>
          <Field label="SKU">
            <input name="sku" maxLength={80} />
          </Field>
          <Field label="Loại">
            <select name="kind">
              <option value="">Tất cả</option>
              {Object.entries(kinds).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Từ (giờ Việt Nam)">
            <input type="datetime-local" name="from" />
          </Field>
          <Field label="Đến (giờ Việt Nam)">
            <input type="datetime-local" name="to" />
          </Field>
        </div>
        <div className="admin-live-actions">
          <button type="submit" className="admin-button primary">
            Tìm biến động
          </button>
          <button
            type="reset"
            className="admin-button"
            onClick={() => setFilters({ page: 1 })}
          >
            Xóa lọc
          </button>
        </div>
      </form>
      {result.isPending ? (
        <LiveLoading />
      ) : result.isError ? (
        <LiveError error={result.error} retry={() => void result.refetch()} />
      ) : (
        <>
          {result.data.items.length ? (
            result.data.items.map((m) => (
              <article className="catalog-movement" key={m.movement_code}>
                <div className="catalog-between">
                  <strong>
                    {m.movement_code} · {m.sku}
                  </strong>
                  <span>{kinds[m.kind]}</span>
                </div>
                <p>
                  Thay đổi tồn: {m.delta_on_hand > 0 ? "+" : ""}
                  {m.delta_on_hand} · Thay đổi giữ:{" "}
                  {m.delta_reserved > 0 ? "+" : ""}
                  {m.delta_reserved}
                </p>
                <p>{m.reason}</p>
                <small>
                  {m.actor_name ?? "Hệ thống"}
                  {m.employee_code ? " · " + m.employee_code : ""} ·{" "}
                  {formatDate(m.created_at)}
                </small>
                <div className="admin-live-actions">
                  {m.stocktake_code && (
                    <Link
                      to={
                        "/admin/inventory?" +
                        new URLSearchParams({
                          tab: "stocktakes",
                          code: m.stocktake_code,
                        })
                      }
                    >
                      {m.stocktake_code}
                    </Link>
                  )}
                  {m.order_code && (
                    <Link
                      to="/admin/orders"
                      state={{ searchOrder: m.order_code }}
                    >
                      {m.order_code}
                    </Link>
                  )}
                  {!m.order_code && !m.stocktake_code && (
                    <span>Không có mã chứng từ liên kết</span>
                  )}
                </div>
              </article>
            ))
          ) : (
            <p>Không tìm thấy biến động.</p>
          )}
          <Pagination
            page={filters.page}
            pageSize={size}
            total={result.data.total}
            onPage={(page) => setFilters((old) => ({ ...old, page }))}
          />
        </>
      )}
    </section>
  );
}
