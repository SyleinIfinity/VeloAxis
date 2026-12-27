import { useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, extractApiError } from "../../../shared/api/client";

export async function responseData<T>(
  promise: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  const { data, error, response } = await promise;
  if (data === undefined || !response.ok)
    throw extractApiError(error, response.status, "Yêu cầu không thành công.");
  return data;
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
}: {
  save: (values: FormData) => Promise<unknown>;
  children: ReactNode;
  label?: string;
  onSaved?: () => void;
  onClose?: () => void;
}) {
  const cache = useQueryClient();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const values = new FormData(event.currentTarget);
    setPending(true);
    setMessage("");
    setFailed(false);
    try {
      await save(values);
      const catalogKeys = [
        "admin-catalog",
        "catalog",
        "catalog-facets",
        "product",
        "home-collections",
        "cart",
      ];
      await cache.invalidateQueries({
        predicate: (query) => catalogKeys.includes(String(query.queryKey[0])),
      });
      setMessage("Đã lưu.");
      onSaved?.();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Không lưu được dữ liệu.",
      );
      setFailed(true);
    } finally {
      setPending(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <fieldset className="catalog-admin-fields" disabled={pending}>
        {children}
      </fieldset>
      {message && <p role={failed ? "alert" : "status"}>{message}</p>}
      <div className="admin-modal-actions">
        {failed && (
          <button
            type="button"
            className="admin-button"
            onClick={() =>
              void cache.invalidateQueries({ queryKey: ["admin-catalog"] })
            }
          >
            Tải lại dữ liệu
          </button>
        )}
        {onClose && (
          <button type="button" className="admin-button" onClick={onClose}>
            Đóng
          </button>
        )}
        <button type="submit" className="admin-button primary" disabled={pending}>
          {pending ? "Đang lưu…" : label}
        </button>
      </div>
    </form>
  );
}

export function QueryError({
  error,
  retry,
}: {
  error: Error;
  retry: () => void;
}) {
  return (
    <section className="admin-card" role="alert">
      <p>{error.message}</p>
      <button className="admin-button" onClick={retry}>
        Thử lại
      </button>
    </section>
  );
}
