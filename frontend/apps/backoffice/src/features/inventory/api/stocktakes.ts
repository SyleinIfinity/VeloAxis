import { api, mutationHeaders, resultData } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";

type Schemas = components["schemas"];
export type Stocktake = Schemas["StocktakeDetail"];
export type StockRow = Schemas["StaffInventoryDTO"];
export type Submission = Schemas["SubmitStocktake"];
export type Review = Schemas["ReviewStocktake"];
export type Filters = {
  page: number;
  status?: Stocktake["status"];
  stocktake_code?: string;
};

export async function listStocktakes(filters: Filters, signal: AbortSignal) {
  return resultData(
    await api.GET("/api/v1/staff/inventory/stocktakes", {
      params: { query: { ...filters, page_size: 10 } },
      signal,
    }),
    "Không tải được danh sách phiếu kiểm kê.",
  );
}

export async function getStocktake(id: string, signal: AbortSignal) {
  return resultData(
    await api.GET("/api/v1/staff/inventory/stocktakes/{stocktake_id}", {
      params: { path: { stocktake_id: id } },
      signal,
    }),
    "Không tải được phiếu kiểm kê.",
  );
}

export async function findStock(q: string, page: number, signal: AbortSignal) {
  const result = await api.GET("/api/v1/staff/inventory", {
    params: { query: { q, page, page_size: 8 } },
    signal,
  });
  const items = resultData(result, "Không tải được tồn kho.");
  return { items, total: Number(result.response.headers.get("X-Total-Count") ?? items.length) };
}

export async function submitStocktake(body: Submission) {
  return resultData(
    await api.POST("/api/v1/staff/inventory/stocktakes", {
      headers: mutationHeaders,
      body,
    }),
    "Không gửi được phiếu kiểm kê.",
  );
}

export async function reviewStocktake(id: string, body: Review) {
  return resultData(
    await api.POST("/api/v1/admin/inventory/stocktakes/{stocktake_id}/review", {
      params: { path: { stocktake_id: id } },
      headers: mutationHeaders,
      body,
    }),
    "Không cập nhật được quyết định.",
  );
}
