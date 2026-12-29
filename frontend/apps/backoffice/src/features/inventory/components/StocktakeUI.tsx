import { ApiError } from "@veloaxis/api-client";
import { useInternalAuth } from "../../auth/InternalAuthContext";
import type { Stocktake } from "../api/stocktakes";

export const statuses = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Đã từ chối",
};

const date = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});

export function formatTime(value: string) {
  return date.format(new Date(value));
}

export function Status({ value }: { value: Stocktake["status"] }) {
  return (
    <span className="count-status" data-status={value}>
      {statuses[value]}
    </span>
  );
}

export function Delta({ value }: { value: number }) {
  return (
    <strong className={value ? "count-difference" : ""}>
      {value > 0 ? "+" : ""}
      {value}
    </strong>
  );
}

export function Failure({ error, retry }: { error: Error; retry?: () => void }) {
  const { logout } = useInternalAuth();
  const status = error instanceof ApiError ? error.status : undefined;
  if (status === 401)
    return (
      <div role="alert">
        Phiên làm việc đã hết hạn.{" "}
        <button type="button" onClick={() => void logout()}>
          Đăng nhập lại
        </button>
      </div>
    );
  return (
    <div role="alert">
      {error instanceof ApiError ? error.message : "Mất kết nối. Hãy kiểm tra mạng và thử lại."}{" "}
      {retry && status !== 403 && (
        <button type="button" onClick={retry}>
          Thử lại
        </button>
      )}
    </div>
  );
}

export function Pager({
  page,
  size,
  total,
  change,
}: {
  page: number;
  size: number;
  total: number;
  change: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages === 1 && page === 1) return null;
  return (
    <div className="count-pager">
      <button type="button" disabled={page <= 1} onClick={() => change(page - 1)}>
        Trang trước
      </button>
      <span aria-live="polite">
        Trang {page}/{pages}
      </span>
      <button type="button" disabled={page >= pages} onClick={() => change(page + 1)}>
        Trang sau
      </button>
    </div>
  );
}
