import { expect, type Page } from "@playwright/test";
import type { components } from "../../../frontend/packages/api-client/generated/schema";

export type Address = components["schemas"]["AddressDTO"];
export type Favorite = components["schemas"]["FavoriteDTO"];
export type Order = components["schemas"]["OrderDTO"];
export const user: components["schemas"]["UserMe"] = {
  id: "11111111-1111-1111-1111-111111111111",
  username: "account03",
  full_name: "Khách Kiểm Thử",
  email: "account03@example.test",
  email_verified: false,
  has_password: true,
  linked_providers: [],
  phone: "0901234567",
  role: "CUSTOMER",
  status: "ACTIVE",
  avatar_url: null,
  default_address: null,
};
export const address: Address = {
  id: "22222222-2222-2222-2222-222222222222",
  address_line: "54 Nguyễn Chí Thanh",
  province_code: "01",
  province_name: "Thành phố Hà Nội",
  ward_code: "00004",
  ward_name: "Phường Ba Đình",
  is_default: true,
  created_at: "2026-12-24T01:00:00Z",
};
export const favorite: Favorite = {
  variant_id: "r1-green-m",
  product_slug: "veloaxis-r1",
  product_name: "VeloAxis R1",
  color: "Xanh",
  size: "M",
  image: "/catalog/photos/r1-green.png",
  unit_price: 20900000,
  list_price: 21900000,
  in_stock: true,
};
const line = {
  variant_id: "r1-green-m",
  sku: "r1-green-m",
  product_name: "VeloAxis R1",
  product_slug: "veloaxis-r1",
  color: "Xanh",
  size: "M",
  image: "/catalog/photos/r1-green.png",
  unit_price: 20900000,
  quantity: 1,
  line_total: 20900000,
};
export function makeOrder(i: number): Order {
  return {
    id: `00000000-0000-0000-0000-${String(i).padStart(12, "0")}`,
    number: `VA-${String(20260 + i).padStart(6, "0")}`,
    status: "CONFIRMED",
    items: [line],
    subtotal: 20900000,
    shipping_fee: 0,
    total: 20900000,
    currency: "VND",
    recipient: { full_name: "Khách Kiểm Thử", phone: "0901234567" },
    shipping_address: {
      country: "VN",
      province: "",
      ward: "",
      street_address: "54 Nguyễn Chí Thanh, Hải Châu, Đà Nẵng",
    },
    email: "account03@example.test",
    created_at: "2026-12-24T01:00:00Z",
    payment_deadline: "2099-12-24T02:00:00Z",
    payment_status: "SUCCEEDED",
    payment_method: "stripe",
    stripe_mode: "mock",
    paid_at: "2026-12-24T01:05:00Z",
    history: [
      { status: "CONFIRMED", at: "2026-12-24T01:05:00Z" },
      { status: "PENDING_PAYMENT", at: "2026-12-24T01:00:00Z" },
    ],
    checkout_eligible: false,
    cancel_eligible: false,
  };
}
export async function mockAccount(
  page: Page,
  options: {
    empty?: boolean;
    pending?: boolean;
    failList?: boolean;
    conflictCancel?: boolean;
    orders?: Order[];
    addresses?: Address[];
    favorites?: Favorite[];
    authenticated?: boolean;
    profile?: typeof user;
  } = {},
) {
  let loggedIn = options.authenticated ?? true;
  const profile = options.profile ?? user;
  let addresses = structuredClone(
    options.addresses ?? (options.empty ? [] : [address]),
  );
  let favorites = structuredClone(
    options.favorites ?? (options.empty ? [] : [favorite]),
  );
  const orders = structuredClone(
    options.orders ??
      (options.empty
        ? []
        : Array.from({ length: 6 }, (_, i) => makeOrder(i + 1))),
  );
  if (options.pending)
    Object.assign(orders[0], {
      status: "PENDING_PAYMENT",
      payment_status: "PENDING",
      paid_at: null,
      checkout_eligible: true,
      cancel_eligible: true,
      history: [{ status: "PENDING_PAYMENT", at: "2026-12-24T01:00:00Z" }],
    });
  const calls = { cancel: 0, list: 0, failList: options.failList ?? false };
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace("/api/v1", "");
    const method = request.method();
    if (path === "/auth/logout") {
      loggedIn = false;
      return route.fulfill({ status: 204 });
    }
    if (path === "/auth/providers")
      return route.fulfill({ json: { google: false, facebook: false } });
    if (path === "/auth/login") {
      loggedIn = true;
      return route.fulfill({ json: profile });
    }
    if (path === "/me")
      return route.fulfill(
        loggedIn
          ? {
              json: {
                ...profile,
                default_address: addresses.find((a) => a.is_default) ?? null,
              },
            }
          : { status: 401, json: { message: "Vui lòng đăng nhập." } },
      );
    if (path === "/locations")
      return route.fulfill({
        json: [
          {
            code: "01",
            name: "Thành phố Hà Nội",
            wards: [{ code: "00004", name: "Phường Ba Đình" }],
          },
          {
            code: "48",
            name: "Thành phố Đà Nẵng",
            wards: [{ code: "20194", name: "Phường Hải Châu" }],
          },
        ],
      });
    if (!loggedIn)
      return route.fulfill({
        status: 401,
        json: { message: "Vui lòng đăng nhập." },
      });
    if (["POST", "PUT", "DELETE"].includes(method))
      expect(request.headers()["x-requested-with"]).toBe("VeloAxis");
    if (path === "/me/addresses" && method === "GET")
      return route.fulfill({ json: addresses });
    if (path.startsWith("/me/addresses") && method !== "GET") {
      const id = path.split("/")[3];
      if (method === "POST")
        addresses.push({
          ...address,
          ...request.postDataJSON(),
          id: crypto.randomUUID(),
          is_default: addresses.length === 0,
        });
      if (method === "PUT" && path.endsWith("/default"))
        addresses = addresses.map((a) => ({ ...a, is_default: a.id === id }));
      else if (method === "PUT")
        addresses = addresses.map((a) =>
          a.id === id ? { ...a, ...request.postDataJSON() } : a,
        );
      if (method === "DELETE") {
        addresses = addresses.filter((a) => a.id !== id);
        if (addresses.length && !addresses.some((a) => a.is_default))
          addresses[0].is_default = true;
        return route.fulfill({ status: 204 });
      }
      return route.fulfill({
        status: method === "POST" ? 201 : 200,
        json: addresses.find((a) => a.id === id) ?? addresses.at(-1),
      });
    }
    if (path === "/me/favorites") return route.fulfill({ json: favorites });
    if (path.startsWith("/me/favorites/")) {
      const variantId = decodeURIComponent(path.split("/").at(-1)!);
      if (method === "DELETE")
        favorites = favorites.filter((f) => f.variant_id !== variantId);
      if (
        method === "POST" &&
        !favorites.some((f) => f.variant_id === variantId)
      )
        favorites.push({ ...favorite, variant_id: variantId });
      return route.fulfill({ status: 204 });
    }
    if (path === "/orders") {
      calls.list++;
      if (calls.failList)
        return route.fulfill({
          status: 503,
          json: { message: "Tạm thời không khả dụng" },
        });
      const status = url.searchParams.get("status");
      const q = url.searchParams.get("q") ?? "";
      const history=url.searchParams.get("status_group")==="history";
      const filtered = orders.filter(
        (o) =>
          (!history||["CANCELLED","EXPIRED","RETURNED"].includes(o.status)) &&
          (!status || o.status === status) &&
          (!q || q === "xe dap" || o.number.includes(q)),
      );
      const current = Number(url.searchParams.get("page") ?? 1);
      const size = Number(url.searchParams.get("page_size") ?? 5);
      return route.fulfill({
        json: {
          items: filtered.slice((current - 1) * size, current * size),
          total: filtered.length,
          page: current,
          page_size: size,
        },
      });
    }
    if (path.endsWith("/checkout"))
      return route.fulfill({ status: 404, json: { message: "Not Found" } });
    const order = orders.find((o) => path.includes(o.id));
    if (path.endsWith("/cancel") && order) {
      calls.cancel++;
      if (options.conflictCancel) {
        Object.assign(order, makeOrder(1));
        return route.fulfill({
          status: 409,
          json: { message: "Đơn hàng không còn đủ điều kiện hủy." },
        });
      }
      Object.assign(order, {
        status: "CANCELLED",
        cancel_eligible: false,
        checkout_eligible: false,
        history: [
          { status: "CANCELLED", at: "2026-12-24T02:00:00Z" },
          ...order.history,
        ],
      });
    }
    return route.fulfill(
      order
        ? { json: order }
        : { status: 404, json: { message: "Không tìm thấy đơn hàng." } },
    );
  });
  return calls;
}

export function historyOrders():Order[]{
  const states=["CANCELLED","SHIPPING","EXPIRED","RETURNED","COMPLETED","EXPIRED","RETURNED","CANCELLED","EXPIRED"] as const;
  return states.map((status,i)=>({...makeOrder(i+1),status,created_at:new Date(Date.UTC(2026,11,25-i)).toISOString()}));
}
