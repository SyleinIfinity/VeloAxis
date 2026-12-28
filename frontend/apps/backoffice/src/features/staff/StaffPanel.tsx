import { type ReactNode } from "react";
import { useQuery, type UseMutationResult } from "@tanstack/react-query";
import { ApiError } from "@veloaxis/api-client";
import { ErrorState, Loading } from "@veloaxis/ui/States";
import { CardLayout } from "../../shared/components/CardLayout";
import { useInternalAuth } from "../auth/InternalAuthContext";

type PanelProps<T> = {
  title: string;
  resource: string;
  load: (signal: AbortSignal) => Promise<T[]>;
  empty: string;
  children: (rows: T[]) => ReactNode;
};

export function StaffPanel<T>({
  title,
  resource,
  load,
  empty,
  children,
}: PanelProps<T>) {
  const { internalUser, logout } = useInternalAuth();
  const query = useQuery({
    queryKey: ["staff", resource, internalUser?.employee_code],
    queryFn: ({ signal }) => load(signal),
    enabled: Boolean(internalUser),
  });
  const status =
    query.error instanceof ApiError ? query.error.status : undefined;
  function content() {
    if (status === 401)
      return (
        <button className="button" onClick={() => void logout()}>
          Phiên đã hết hạn. Đăng nhập lại
        </button>
      );
    if (status === 403)
      return <p role="alert">Bạn không có quyền xem mục này.</p>;
    if (query.isError)
      return (
        <ErrorState
          title="Không tải được dữ liệu"
          retry={() => void query.refetch()}
        />
      );
    if (query.isPending) return <Loading label="Đang tải dữ liệu" />;
    return query.data.length ? children(query.data) : <p>{empty}</p>;
  }
  return (
    <CardLayout className="staff-card" title={title}>
      {content()}
    </CardLayout>
  );
}

export function ActionResult<T>({
  action,
}: {
  action: UseMutationResult<string, Error, T>;
}) {
  if (action.isError)
    return (
      <p role="alert">
        {action.error instanceof ApiError
          ? action.error.message
          : "Không thể gửi yêu cầu."}
      </p>
    );
  return action.data ? <p role="status">{action.data}</p> : null;
}
