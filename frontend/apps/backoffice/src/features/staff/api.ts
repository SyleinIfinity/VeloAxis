import { api, extractApiError, mutationHeaders } from "@veloaxis/api-client";

function unwrap<T>({
  data,
  error,
  response,
}: {
  data?: T;
  error?: unknown;
  response: Response;
}): T {
  if (!response.ok || data == null)
    throw extractApiError(error, response.status, "Không tải được dữ liệu.");
  return data;
}

export async function orders(signal: AbortSignal) {
  return unwrap(await api.GET("/api/v1/staff/orders", { signal })).items;
}

export async function inventory(signal: AbortSignal) {
  return unwrap(await api.GET("/api/v1/staff/inventory", { signal }));
}

export async function releases(signal: AbortSignal) {
  return unwrap(
    await api.GET("/api/v1/operations/voucher-releases", { signal }),
  ).items;
}

export async function reportIssue(variantId: string) {
  const issue = unwrap(
    await api.POST("/api/v1/staff/inventory/{variant_id}/issues", {
      params: { path: { variant_id: variantId } },
      headers: mutationHeaders,
      body: { reason: "Staff báo kiểm tra chênh lệch tồn kho thực tế" },
    }),
  );
  return "Đã gửi yêu cầu " + issue.issue_code + " đến quản trị viên.";
}

export async function pauseRelease({
  id,
  version,
}: {
  id: string;
  version: number;
}) {
  const { response, error } = await api.POST(
    "/api/v1/operations/voucher-releases/{release_id}/pause",
    {
      params: { path: { release_id: id } },
      headers: mutationHeaders,
      body: { version, reason: "Staff tạm dừng cấp mới để kiểm tra hạn mức" },
    },
  );
  if (!response.ok)
    throw extractApiError(error, response.status, "Không thể tạm dừng.");
  return "Đã tạm dừng cấp mới đợt voucher.";
}
