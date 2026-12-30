import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { CloseIcon } from "../../shared/ui/icons";
import {
  fetchNotifications,
  inboxKeys,
  markNotificationRead,
  notificationTarget,
  type Notification,
} from "./api";

const date = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  dateStyle: "short",
  timeStyle: "short",
});

export function NotificationInbox({
  customerId,
  close: onClose,
  onError,
  badgeFailed,
  refresh,
}: {
  customerId: string;
  close: () => void;
  onError: (error: unknown) => void;
  badgeFailed: boolean;
  refresh: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const activeFilter = useRef<HTMLButtonElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const focusAfterRead = useRef<{ id: string; index: number } | null>(null);
  const navigate = useNavigate();
  const client = useQueryClient();
  const [unread, setUnread] = useState(false);
  const [page, setPage] = useState(1);
  const [invalidLink, setInvalidLink] = useState(false);
  const query = useQuery({
    queryKey: inboxKeys.page(customerId, unread, page),
    queryFn: ({ signal }) => fetchNotifications(unread, page, signal),
    gcTime: 0,
    staleTime: unread && page === 1 ? 60_000 : 0,
  });
  useLayoutEffect(() => {
    onError(query.error);
  }, [query.error, onError]);
  const lastPage = query.data
    ? Math.max(1, Math.ceil(query.data.total / query.data.page_size))
    : page;
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    if (page > lastPage) setPage(lastPage);
  }, [page, lastPage]);
  useEffect(() => {
    list.current?.scrollTo(0, 0);
  }, [page, unread]);

  function close() {
    dialog.current?.close();
    onClose();
  }

  function follow(item: Notification) {
    const path = notificationTarget(item.target_path);
    if (!path) {
      setInvalidLink(true);
      return;
    }
    close();
    navigate(path);
  }

  const mutationKey = [...inboxKeys.customer(customerId), "read"];
  const saving = useIsMutating({ mutationKey }) > 0;
  const mutation = useMutation({
    mutationKey,
    mutationFn: ({ item }: { item: Notification; visit: boolean }) =>
      markNotificationRead(item.id),
    retry: false,
    gcTime: 0,
    onError,
    // Only the server knows the new total and the first read_at. Refresh both filters.
    onSuccess: () =>
      client.invalidateQueries({ queryKey: inboxKeys.customer(customerId) }),
  });

  useLayoutEffect(() => {
    const pending = focusAfterRead.current;
    if (!pending || saving || mutation.isPending) return;
    if (mutation.isError) {
      retry.current?.focus();
    } else {
      if (!mutation.isSuccess || page > lastPage || query.isPending) return;
      const rows =
        list.current?.querySelectorAll<HTMLButtonElement>(".notification-item");
      const same =
        query.data?.items.findIndex((item) => item.id === pending.id) ?? -1;
      const index =
        same >= 0 ? same : Math.min(pending.index, (rows?.length ?? 0) - 1);
      (rows?.[index] ?? activeFilter.current)?.focus();
    }
    focusAfterRead.current = null;
  }, [saving, mutation.status, page, lastPage, query.data, query.isPending]);

  function read(item: Notification, visit: boolean) {
    if (client.isMutating({ mutationKey })) return;
    setInvalidLink(false);
    if (item.read_at) {
      if (visit) follow(item);
      return;
    }
    focusAfterRead.current = {
      id: item.id,
      index: query.data?.items.findIndex((row) => row.id === item.id) ?? 0,
    };
    // The initiating button will be disabled and may disappear on refresh.
    dialog.current?.focus({ preventScroll: true });
    mutation.mutate(
      { item, visit },
      {
        // The observer is detached if the customer changes or the dialog closes.
        onSuccess: (saved) => {
          if (visit) follow(saved);
        },
      },
    );
  }

  function change(nextPage: number, nextUnread = unread) {
    mutation.reset();
    setInvalidLink(false);
    setUnread(nextUnread);
    setPage(nextPage);
  }

  return createPortal(
    <dialog
      ref={dialog}
      className="notification-inbox"
      aria-labelledby="inbox-heading"
      onCancel={close}
      onClick={(event) => {
        if (event.target === dialog.current) close();
      }}
    >
      <div className="notification-panel">
        <div className="notification-heading">
          <h2 id="inbox-heading">Thông báo</h2>
          <button
            type="button"
            autoFocus
            onClick={close}
            aria-label="Đóng thông báo"
          >
            <CloseIcon />
          </button>
        </div>
        <div
          className="notification-filters"
          role="group"
          aria-label="Lọc thông báo"
        >
          {[false, true].map((value) => (
            <button
              type="button"
              key={String(value)}
              ref={unread === value ? activeFilter : undefined}
              disabled={saving}
              aria-pressed={unread === value}
              onClick={() => change(1, value)}
            >
              {value ? "Chưa đọc" : "Tất cả"}
            </button>
          ))}
        </div>
        {(query.isError || badgeFailed) && (
          <div role="alert" className="notification-message">
            {query.isError
              ? "Chưa tải được thông báo."
              : "Chưa cập nhật được số chưa đọc."}
            <button type="button" onClick={refresh}>
              Thử lại
            </button>
          </div>
        )}
        {mutation.isError && (
          <div className="notification-message" role="alert">
            Chưa đánh dấu được thông báo.
            <button
              ref={retry}
              onClick={() =>
                read(mutation.variables.item, mutation.variables.visit)
              }
            >
              Thử lại
            </button>
          </div>
        )}
        {invalidLink && (
          <div className="notification-message" role="alert">
            Liên kết này không còn khả dụng.
            <button onClick={() => setInvalidLink(false)}>
              Quay lại hộp thư
            </button>
          </div>
        )}
        <div
          className="notification-list"
          ref={list}
          aria-busy={query.isPending || saving}
        >
          {query.isPending || page > lastPage ? (
            <p role="status">Đang tải thông báo…</p>
          ) : !query.data ? null : !query.data.items.length ? (
            <p role="status">
              {unread
                ? "Bạn đã đọc hết thông báo."
                : "Bạn chưa có thông báo nào."}
            </p>
          ) : (
            <ul>
              {query.data.items.map((item) => (
                <li key={item.id} className={item.read_at ? "" : "is-unread"}>
                  <button
                    type="button"
                    className="notification-item"
                    onClick={() => read(item, true)}
                    disabled={saving}
                  >
                    <strong>{item.title}</strong>
                    <span>{item.body}</span>
                    <span className="notification-meta">
                      <time dateTime={item.created_at}>
                        {date.format(new Date(item.created_at))}
                      </time>
                      {!item.read_at && <b>Chưa đọc</b>}
                    </span>
                  </button>
                  {!item.read_at && (
                    <button
                      type="button"
                      disabled={saving}
                      className="notification-mark"
                      onClick={() => read(item, false)}
                    >
                      {mutation.isPending &&
                      mutation.variables.item.id === item.id
                        ? "Đang lưu…"
                        : "Đánh dấu đã đọc"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
        {lastPage > 1 && page <= lastPage && (
          <nav className="notification-pager" aria-label="Phân trang thông báo">
            <button
              disabled={page === 1 || saving}
              onClick={() => change(page - 1)}
            >
              Trang trước
            </button>
            <span>
              Trang {page} / {lastPage}
            </span>
            <button
              disabled={page === lastPage || saving}
              onClick={() => change(page + 1)}
            >
              Trang sau
            </button>
          </nav>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
