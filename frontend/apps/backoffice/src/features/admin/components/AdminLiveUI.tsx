import { ApiError, resultData } from "@veloaxis/api-client";
import { useEffect, useRef, type ReactNode } from "react";
import { useInternalAuth } from "../../auth/InternalAuthContext";
import { CardLayout } from "../../../shared/components/CardLayout";

export function liveResult<T>(result: { data?: T; error?: unknown; response: Response }, fallback: string): T {
  if (result.response.status === 429) {
    const retry = result.response.headers.get("Retry-After");
    const seconds = retry ? Number(retry) : NaN;
    const until = retry && !Number.isFinite(seconds) ? Date.parse(retry) : Date.now() + seconds * 1000;
    const message = Number.isFinite(until) && until > Date.now()
      ? `Quá nhiều yêu cầu. Có thể thử lại sau ${Math.ceil((until - Date.now()) / 1000)} giây.`
      : "Quá nhiều yêu cầu. Chờ một lúc trước khi thử lại.";
    throw new ApiError(429, message);
  }
  return resultData(result, fallback);
}

export function errorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    if (error.status === 403) return "Bạn không có quyền thực hiện thao tác này.";
    if (error.status === 404) return "Không tìm thấy bản ghi hoặc bản ghi không còn trong phạm vi truy cập.";
    if (error.status === 409) return "Dữ liệu đã thay đổi hoặc thao tác không còn hợp lệ. Kiểm tra lại dữ liệu mới trước khi xác nhận.";
    if (error.status === 429) return error.message;
    if (error.status >= 500) return "Máy chủ chưa phản hồi thành công. Cần đọc lại kết quả trước khi thực hiện thao tác khác.";
    if (error.status === 422) {
      const fields = Array.isArray(error.details) ? error.details.flatMap((entry: unknown) => {
        if (!entry || typeof entry !== "object") return [];
        const item = entry as { loc?: unknown[]; msg?: string };
        const field = item.loc?.slice(1).join(".");
        return field ? [`${field}: ${item.msg ?? "Không hợp lệ"}`] : [];
      }) : [];
      return fields.length ? fields.join("; ") : error.message;
    }
    return error.message;
  }
  return "Không kết nối được máy chủ. Kiểm tra mạng và tải lại dữ liệu.";
}

export function useAdminAccessError(error: unknown) {
  const { setInternalUser, refreshInternalUser } = useInternalAuth();
  const handled = useRef<unknown>(null);
  useEffect(() => {
    if (!(error instanceof ApiError) || handled.current === error) return;
    handled.current = error;
    if (error.status === 401) setInternalUser(null);
    if (error.status === 403) void refreshInternalUser();
  }, [error, setInternalUser, refreshInternalUser]);
}

export function LiveError({ error, retry }: { error: unknown; retry: () => void }) {
  useAdminAccessError(error);
  return <div className="admin-live-error" role="alert">
    <strong>Không thể tải dữ liệu</strong>
    <p>{errorMessage(error)}</p>
    <button type="button" className="admin-button" onClick={retry}>Tải lại</button>
  </div>;
}

export function LiveLoading({ label = "Đang tải dữ liệu…" }: { label?: string }) {
  return <p className="admin-live-loading" role="status">{label}</p>;
}

// A native modal traps keyboard focus and restores focus when it closes.
export function ConfirmDialog({ title, children, busy, onClose }: {
  title: string; children: ReactNode; busy: boolean; onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (previous?.isConnected) queueMicrotask(() => { if (previous.isConnected) previous.focus(); });
    };
  }, []);
  return <dialog ref={dialogRef} className="admin-live-dialog" aria-label={title} onCancel={event => {
    event.preventDefault();
    if (!busy) onClose();
  }}>
    <div className="admin-live-dialog-head">
      <h2>{title}</h2>
      <button className="admin-button" type="button" disabled={busy} onClick={onClose}>Đóng</button>
    </div>
    {children}
  </dialog>;
}

export function Details({ entries }: { entries: [string, ReactNode][] }) {
  return <dl className="admin-live-fields">{entries.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? "—"}</dd></div>)}</dl>;
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return <CardLayout className="admin-card admin-live-section" title={title}>{children}</CardLayout>;
}
