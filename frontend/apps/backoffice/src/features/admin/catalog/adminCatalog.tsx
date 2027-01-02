import { useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@veloaxis/api-client";
import { useProductDraft } from "./productDrafts";
import {
  ConfirmDialog,
  LiveError,
  liveResult,
  useAdminAccessError,
  errorMessage,
} from "../components/AdminLiveUI";

export async function responseData<T>(
  promise: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  return liveResult(await promise, "Yêu cầu không thành công.");
}

export function useTaxonomy() {
  return useQuery({
    queryKey: ["admin-catalog", "taxonomy"],
    queryFn: async ({ signal }) => {
      const [categories, brands] = await Promise.all([
        responseData(api.GET("/api/v1/admin/categories", { signal })),
        responseData(api.GET("/api/v1/admin/brands", { signal })),
      ]);
      return { categories, brands };
    },
  });
}

export const formText = (form: FormData, name: string) =>
  String(form.get(name) ?? "").trim();
export const formNumber = (form: FormData, name: string) =>
  formText(form, name) ? Number(formText(form, name)) : null;

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="admin-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function SaveForm({
  save,
  children,
  label = "Lưu",
  onSaved,
  onClose,
  confirm,
  onDirty,
  disabled = false,
}: {
  save: (values: FormData) => Promise<unknown>;
  children: ReactNode;
  label?: string;
  onSaved?: (result: unknown) => void;
  onClose?: () => void;
  confirm?: (values: FormData) => string | undefined;
  onDirty?: (dirty: boolean) => void;
  disabled?: boolean;
}) {
  const cache = useQueryClient();
  const draft = useProductDraft();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState<unknown>(null);
  const [blocked, setBlocked] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    values: FormData;
    text: string;
    action: (values: FormData) => Promise<unknown>;
  }>();
  useAdminAccessError(failure);
  function changed(value: boolean) {
    setDirty(value);
    if (draft) draft.change(value);
    else onDirty?.(value);
  }
  async function invalidate() {
    await cache.invalidateQueries({
      predicate: (query) =>
        ["admin-catalog", "admin-inventory", "staff", "stocktakes"].includes(
          String(query.queryKey[0]),
        ) &&
        !(
          draft?.productId &&
          query.queryKey[0] === "admin-catalog" &&
          query.queryKey[1] === "detail" &&
          query.queryKey[2] === draft.productId
        ),
    });
  }
  async function submit(values: FormData, action = save) {
    if (pending || blocked || disabled || (draft && !draft.begin())) return;
    setPending(true);
    setMessage("");
    setFailure(null);
    setConfirmation(undefined);
    try {
      // A product confirmation may have been opened before another section
      // advanced the version. Use the current save callback and current gate.
      const result = await (draft ? save : action)(values);
      if (draft) {
        // Keep every draft until a successful authoritative detail read.
        await draft.reload();
        await invalidate();
        draft.saved();
      } else {
        changed(false);
        await invalidate();
      }
      setMessage("Đã lưu.");
      onSaved?.(result);
    } catch (error) {
      setFailure(error);
      setMessage(
        error instanceof ApiError
          ? errorMessage(error)
          : error instanceof Error && !(error instanceof TypeError)
            ? error.message
            : errorMessage(error),
      );
      if (
        error instanceof TypeError ||
        (error instanceof ApiError &&
          (error.status === 409 ||
            error.status >= 500 ||
            error.status === 403 ||
            error.status === 404))
      ) {
        if (draft) {
          draft.requireReview();
          try {
            await draft.reload();
            draft.reviewed();
          } catch {
            // Retain this form; the review panel offers another read, never a retry write.
          }
        } else setBlocked(true);
      }
    } finally {
      draft?.end();
      setPending(false);
    }
  }
  function close() {
    if (onDirty || !dirty || window.confirm("Bỏ các thay đổi chưa lưu?"))
      onClose?.();
  }
  function request(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || blocked || disabled || (draft ? !draft.canSave : false))
      return;
    const values = new FormData(event.currentTarget);
    const text = confirm?.(values);
    if (text) setConfirmation({ values, text, action: save });
    else void submit(values);
  }
  return (
    <>
      <form onSubmit={request} onChange={() => changed(true)}>
        <fieldset
          className="catalog-admin-fields"
          disabled={pending || blocked}
        >
          {children}
        </fieldset>
        {message && <p role={failure ? "alert" : "status"}>{message}</p>}
        {blocked && (
          <p role="alert">
            Đọc lại dữ liệu và kiểm tra kết quả trên máy chủ trước khi gửi tiếp.
            Nội dung đang nhập chưa được tự động gửi lại.
          </p>
        )}
        <div className="admin-modal-actions">
          {blocked && (
            <button
              type="button"
              className="admin-button"
              onClick={async () => {
                if (
                  !window.confirm(
                    "Tải lại dữ liệu mới để đối chiếu? Form có thể trở về dữ liệu đã lưu.",
                  )
                )
                  return;
                await invalidate();
                setMessage(
                  "Đã yêu cầu đọc lại. Đối chiếu dữ liệu trước khi thao tác; đóng và mở lại form sau khi kiểm tra.",
                );
              }}
            >
              Tải lại dữ liệu
            </button>
          )}
          {onClose && (
            <button
              type="button"
              className="admin-button"
              disabled={pending}
              onClick={close}
            >
              Đóng
            </button>
          )}
          <button
            type="submit"
            className="admin-button primary"
            disabled={
              pending || blocked || disabled || (draft ? !draft.canSave : false)
            }
          >
            {pending ? "Đang lưu…" : label}
          </button>
        </div>
      </form>
      {confirmation && (
        <ConfirmDialog
          title="Xác nhận thay đổi"
          busy={pending}
          onClose={() => setConfirmation(undefined)}
        >
          <p>{confirmation.text}</p>
          <div className="admin-live-actions">
            <button
              type="button"
              className="admin-button"
              onClick={() => setConfirmation(undefined)}
            >
              Hủy bỏ
            </button>
            <button
              type="button"
              className="admin-button primary"
              disabled={pending || disabled || (draft ? !draft.canSave : false)}
              onClick={() =>
                void submit(confirmation.values, confirmation.action)
              }
            >
              Xác nhận
            </button>
          </div>
        </ConfirmDialog>
      )}
    </>
  );
}

export function QueryError({
  error,
  retry,
}: {
  error: Error;
  retry: () => void;
}) {
  return <LiveError error={error} retry={retry} />;
}
