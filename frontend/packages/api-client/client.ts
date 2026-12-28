import createClient from "openapi-fetch";
import type { paths } from "./generated/schema";

export const mutationHeaders = { "X-Requested-With": "VeloAxis" };

export const api = createClient<paths>({
  credentials: "include",
});

export class ApiError extends Error {
  status: number;
  code: string;
  requestId?: string;
  details?: unknown;

  constructor(
    status: number,
    message: string,
    code = `HTTP_${status}`,
    requestId?: string,
    details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.details = details;
  }
}

export function extractApiError(
  error: unknown,
  status: number,
  fallback: string,
): ApiError {
  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    const requestId =
      typeof record.request_id === "string" ? record.request_id : undefined;
    const details = record.details ?? record.detail;
    if (typeof record.message === "string" && record.message.trim()) {
      const code =
        typeof record.code === "string" ? record.code : `HTTP_${status}`;
      return new ApiError(status, record.message, code, requestId, details);
    }
    if (typeof record.detail === "string" && record.detail.trim()) {
      return new ApiError(status, record.detail, `HTTP_${status}`, requestId);
    }
    if (Array.isArray(record.detail) && record.detail.length > 0) {
      const first = record.detail[0] as Record<string, unknown>;
      if (typeof first?.msg === "string" && first.msg.trim()) {
        return new ApiError(
          status,
          first.msg,
          "VALIDATION_ERROR",
          requestId,
          record.detail,
        );
      }
    }
  }
  return new ApiError(status, fallback);
}

export function resultData<T>(
  result: { data?: T; error?: unknown; response: Response },
  fallback: string,
): T {
  if (!result.response.ok || !result.data)
    throw extractApiError(result.error, result.response.status, fallback);
  return result.data;
}
