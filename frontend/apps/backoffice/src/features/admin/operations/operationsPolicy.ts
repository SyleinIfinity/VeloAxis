export const staffStatuses = { INVITED: "Chờ kích hoạt", ACTIVE: "Đang hoạt động", SUSPENDED: "Tạm khóa", REVOKED: "Đã thu hồi" } as const;
export const issueStatuses = { OPEN: "Mới", IN_REVIEW: "Đang xử lý", RESOLVED: "Đã ghi kết quả", CLOSED: "Đã đóng" } as const;
export const releaseStatuses = { DRAFT: "Nháp", SCHEDULED: "Đã lên lịch", ACTIVE: "Đang mở", PAUSED: "Tạm dừng", ENDED: "Đã kết thúc" } as const;
export const mailStatuses = { PENDING: "Đang chờ", SENDING: "Đang gửi", PROVIDER_ACCEPTED: "Nhà cung cấp đã tiếp nhận", FAILED_PERMANENT: "Thất bại xác nhận", OUTCOME_UNKNOWN: "Chưa rõ kết quả", CANCELLED: "Đã hủy" } as const;
export const recipientStatuses = { SELECTED: "Đã chọn", GRANTED: "Đã cấp", SKIPPED: "Bỏ qua", ISSUED: "Đã cấp" } as const;

export type StaffStatus = keyof typeof staffStatuses;
export type IssueStatus = keyof typeof issueStatuses;
export type ReleaseStatus = keyof typeof releaseStatuses;
export type MailStatus = keyof typeof mailStatuses;

export function staffTransitions(status: StaffStatus): ("ACTIVE" | "SUSPENDED" | "REVOKED")[] {
  switch (status) {
    case "INVITED": return ["REVOKED"];
    case "ACTIVE": return ["SUSPENDED", "REVOKED"];
    case "SUSPENDED": return ["ACTIVE", "REVOKED"];
    default: return [];
  }
}
export function issueNext(status: IssueStatus): Exclude<IssueStatus, "OPEN"> | undefined {
  return ({ OPEN: "IN_REVIEW", IN_REVIEW: "RESOLVED", RESOLVED: "CLOSED", CLOSED: undefined } as const)[status];
}
type IssueRevision = {status: IssueStatus; resolution: string | null; handled_by: string | null; closed_at: string | null};
export function sameIssueRevision(before: IssueRevision, after: IssueRevision) {
  return before.status === after.status && before.resolution === after.resolution &&
    before.handled_by === after.handled_by && before.closed_at === after.closed_at;
}
export function releaseTransitions(status: ReleaseStatus, endsAt: string, now = Date.now()): ("pause" | "resume" | "end")[] {
  if (!Number.isFinite(Date.parse(endsAt)) || Date.parse(endsAt) <= now) return [];
  if (status === "ACTIVE" || status === "SCHEDULED") return ["pause", "end"];
  return status === "PAUSED" ? ["resume", "end"] : [];
}
export function canPublishRelease(release: {status: ReleaseStatus; channel: "PUBLIC" | "TARGETED"; ends_at: string}, archived: boolean, now = Date.now()) {
  // Loyalty filter is not approved. Do not make a client-side override.
  return release.status === "DRAFT" && release.channel === "PUBLIC" && !archived && Date.parse(release.ends_at) > now;
}
export const retryEvents = [
  "VOUCHER_GRANTED", "ORDER_DELIVERY_FAILED", "ORDER_COD_COLLECTED",
  "ORDER_STATUS_UPDATED", "ORDER_PAYMENT_SUCCEEDED",
] as const;
type MailDelivery = {status: MailStatus; event_type: string; next_attempt_at: string; accepted_at: string | null; provider_message_id: string | null; attempt_count: number};
type MailAttempt = {attempt_no: number; status: string; provider_message_id: string | null};
export function retryEligibility(delivery: MailDelivery, attempts: MailAttempt[], total: number, now = Date.now()): string | null {
  if (delivery.status !== "FAILED_PERMANENT") return "Chỉ thử lại thư đã xác nhận thất bại.";
  if (!(retryEvents as readonly string[]).includes(delivery.event_type)) return "Dùng luồng cấp lại xác thực hoặc lời mời tương ứng.";
  if (!Number.isFinite(Date.parse(delivery.next_attempt_at)) || Date.parse(delivery.next_attempt_at) > now) return "Chưa đến hạn thử lại.";
  if (delivery.accepted_at || delivery.provider_message_id) return "Đã có bằng chứng tiếp nhận; không gửi lại.";
  if (!attempts.length || attempts.length !== total || new Set(attempts.map(a => a.attempt_no)).size !== total || total !== delivery.attempt_count) return "Chưa có đầy đủ lịch sử lần gửi.";
  const latest = [...attempts].sort((a,b) => b.attempt_no - a.attempt_no)[0];
  if (attempts.some(a => a.provider_message_id || !["FAILED", "RETRYABLE"].includes(a.status)) || !["FAILED", "RETRYABLE"].includes(latest.status)) return "Có lần gửi chưa rõ hoặc đã tiếp nhận; không gửi lại.";
  return null; // Server still checks source validity, leases and concurrency.
}
export function integerValue(value: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= min && number <= max ? number : null;
}
export function vietnamDateTime(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) return null;
  const full = value.length === 16 ? value + ":00" : value;
  const timestamp = Date.parse(full + "+07:00");
  if (!Number.isFinite(timestamp)) return null;
  const reconstructed = new Date(timestamp + 7 * 3600000).toISOString().slice(0, 19);
  return reconstructed === full ? new Date(timestamp).toISOString() : null;
}
export function vietnamInput(value: string): string {
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time + 7 * 3600000).toISOString().slice(0, 19) : "";
}
export function nextDate(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const time = Date.parse(value + "T00:00:00Z");
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value) return null;
  const next = new Date(time + 86400000).toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(next) ? next : null;
}
export function reportRange(from: string, inclusiveTo: string) {
  const to = nextDate(inclusiveTo);
  return nextDate(from) && to && from <= inclusiveTo ? { from, to } : null;
}
export function safeAuditChanges(changes: Record<string, unknown>) {
  // Deliberate allow-list. Never expose arbitrary reason, email, tokens or JSON.
  const codes = /^(?:NV|QT|KH|YC|VA|GD|PKK|BDK|KM|PH|VX|DM|TH|SP|TV)-[A-Z0-9-]{1,40}$/i;
  const states = /^(?:ACTIVE|INVITED|SUSPENDED|REVOKED|PENDING|IN_REVIEW|OPEN|RESOLVED|CLOSED|DRAFT|SCHEDULED|PAUSED|ENDED|SHIPPING|PREPARING|CONFIRMED|COMPLETED|RETURNED|CANCELLED|EXPIRED|APPROVED|REJECTED|FAILED_PERMANENT|PROVIDER_ACCEPTED|OUTCOME_UNKNOWN|SUCCEEDED|REFUNDED|AVAILABLE|HELD|USED|HIDDEN|DISCONTINUED)$/;
  const result: [string, string][] = [];
  for (const key of ["code", "employee_code", "issue_code", "stocktake_code", "order_code", "release_code", "program_code", "movement_code", "status", "version"] as const) {
    const value = changes[key];
    if (key === "version" && typeof value === "number" && Number.isSafeInteger(value) && value > 0) result.push(["Phiên bản", String(value)]);
    else if (typeof value === "string" && (key === "status" ? states.test(value) : codes.test(value))) result.push([key === "status" ? "Trạng thái" : "Mã nghiệp vụ", value]);
  }
  return result;
}
