import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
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
}: {
  customerId: string;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const client = useQueryClient();
  const [unread, setUnread] = useState(false);
  const [page, setPage] = useState(1);
  const [invalidLink, setInvalidLink] = useState(false);
  const query = useQuery({
    queryKey: inboxKeys.page(customerId, unread, page),
    queryFn: ({ signal }) => fetchNotifications(unread, page, signal),
    gcTime: 0,
    staleTime: 0,
  });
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
    // Only the server knows the new total and the first read_at. Refresh both filters.
    onSuccess: () =>
      client.invalidateQueries({ queryKey: inboxKeys.customer(customerId) }),
  });

  function read(item: Notification, visit: boolean) {
    if (client.isMutating({ mutationKey })) return;
    setInvalidLink(false);
    if (item.read_at) {
      if (visit) follow(item);
      return;
    }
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
              disabled={saving}
              aria-pressed={unread === value}
              onClick={() => change(1, value)}
            >
              {value ? "Chưa đọc" : "Tất cả"}
            </button>
          ))}
        </div>
        {mutation.isError && (
          <div className="notification-message" role="alert">
            Chưa đánh dấu được thông báo.
            <button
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
          ) : query.isError ? (
            <div role="alert" className="notification-message">
              Chưa tải được thông báo.{" "}
              <button onClick={() => void query.refetch()}>Thử lại</button>
            </div>
          ) : !query.data.items.length ? (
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
