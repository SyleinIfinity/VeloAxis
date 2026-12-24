import createClient from "openapi-fetch";
import type { paths } from "./generated/schema";

export const mutationHeaders = { "X-Requested-With": "VeloAxis" };

export const api = createClient<paths>({
  credentials: "include",
});

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, message: string, code = `HTTP_${status}`) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function extractApiError(
  error: unknown,
  status: number,
  fallback: string,
): ApiError {
  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    if (typeof record.message === "string" && record.message.trim()) {
      const code =
        typeof record.code === "string" ? record.code : `HTTP_${status}`;
      return new ApiError(status, record.message, code);
    }
    if (typeof record.detail === "string" && record.detail.trim()) {
      return new ApiError(status, record.detail);
    }
    if (Array.isArray(record.detail) && record.detail.length > 0) {
      const first = record.detail[0] as Record<string, unknown>;
      if (typeof first?.msg === "string" && first.msg.trim()) {
        return new ApiError(status, first.msg);
      }
    }
  }
  return new ApiError(status, fallback);
}
