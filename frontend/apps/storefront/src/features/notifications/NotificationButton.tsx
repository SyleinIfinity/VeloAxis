import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { useAuth } from "../auth/AuthContext";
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
  const button = useRef<HTMLButtonElement>(null);
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const visible = open ?? openedAt === key;
  const count = useQuery({
    queryKey: inboxKeys.page(customerId, true, 1),
    queryFn: ({ signal }) => fetchNotifications(true, 1, signal),
    refetchInterval: 60_000,
    gcTime: 0,
  });
  const total = count.isSuccess ? count.data.total : undefined;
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
          close={() => toggle(false)}
        />
      )}
    </>
  );
}
