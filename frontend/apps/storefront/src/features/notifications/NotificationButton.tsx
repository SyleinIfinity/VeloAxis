import { focusManager, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@veloaxis/api-client";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useLocation } from "react-router";
import { AUTH_ME_QUERY_KEY, useAuth } from "../auth/AuthContext";
import { fetchNotifications, inboxKeys } from "./api";
import { NotificationInbox } from "./NotificationInbox";
import "./notifications.css";

type Props = {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function NotificationButton(props: Props) {
  const { user, isLoading } = useAuth();
  if (isLoading || user?.role !== "CUSTOMER") return null;
  return <CustomerButton key={user.id} customerId={user.id} {...props} />;
}

function CustomerButton({
  customerId,
  open,
  onOpenChange,
}: Props & { customerId: string }) {
  const { key } = useLocation();
  const { user, setUser } = useAuth();
  const client = useQueryClient();
  const button = useRef<HTMLButtonElement>(null);
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const visible = open ?? openedAt === key;
  const count = useQuery({
    queryKey: inboxKeys.page(customerId, true, 1),
    queryFn: ({ signal }) => fetchNotifications(true, 1, signal),
    gcTime: 0,
  });
  const total = count.data?.total;

  // The bell and unread page 1 share a query. Refresh each active page once.
  const refresh = useCallback(() => {
    void client.refetchQueries(
      { queryKey: inboxKeys.customer(customerId), type: "active" },
      { cancelRefetch: false },
    );
  }, [client, customerId]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (focusManager.isFocused()) refresh();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const handleError = useCallback(
    (error: unknown) => {
      if (!(error instanceof ApiError) || error.status !== 401) return;
      // A PATCH may finish after logout and a new login, even for the same ID.
      if (client.getQueryData(AUTH_ME_QUERY_KEY) !== user) return;
      const scope = { queryKey: inboxKeys.customer(customerId) };
      void client.cancelQueries(scope);
      client.removeQueries(scope);
      onOpenChange?.(false);
      setUser(null);
    },
    [client, customerId, user, setUser, onOpenChange],
  );
  useLayoutEffect(() => {
    handleError(count.error);
  }, [count.error, handleError]);
  useEffect(() => {
    if (openedAt && openedAt !== key) {
      setOpenedAt(null);
      onOpenChange?.(false);
    }
  }, [key, openedAt, onOpenChange]);

  function toggle(next: boolean) {
    if (next && count.isError) void count.refetch();
    setOpenedAt(next ? key : null);
    onOpenChange?.(next);
    if (!next) button.current?.focus({ preventScroll: true });
  }

  return (
    <>
      <button
        type="button"
        ref={button}
        className="header-icon notification-button"
        aria-haspopup="dialog"
        aria-expanded={visible}
        aria-label={
          total === undefined ? "Thông báo" : `Thông báo, ${total} chưa đọc`
        }
        onClick={() => toggle(!visible)}
      >
        <svg
          className="shop-icon"
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 9a6 6 0 0 0-12 0c0 5-2 6-2 8h16c0-2-2-3-2-8ZM10 20a2.5 2.5 0 0 0 4 0M12 2v1" />
        </svg>
        {!!total && (
          <span aria-hidden="true" className="notification-count">
            {total}
          </span>
        )}
      </button>
      {visible && (
        <NotificationInbox
          customerId={customerId}
          onError={handleError}
          badgeFailed={count.isError}
          refresh={refresh}
          close={() => toggle(false)}
        />
      )}
    </>
  );
}
