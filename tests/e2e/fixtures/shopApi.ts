import type { Page, Route } from "@playwright/test";

// API giả lập cho Storefront ở chế độ API (cấu hình split). Không chạm máy chủ thật.
export const shop = "http://127.0.0.1:5273";

export type Json = Record<string, any>;

export const prices: Record<string, number> = { "sku-1": 1_450_000, "sku-2": 500_000, "sku-3": 90_000 };

export const address = {
  id: "address-a",
  recipient_name: "Người nhận A",
  recipient_phone: "0911111111",
  address_line: "1 Bạch Đằng",
  province_code: "48",
  province_name: "Đà Nẵng",
  ward_code: "20200",
  ward_name: "Hòa Cường",
  is_default: true,
};

export const customer = (id: string) => ({
  id,
  role: "CUSTOMER",
  username: id,
  full_name: `Khách ${id}`,
  phone: "0900000000",
  email: `${id}@example.test`,
  email_verified: true,
  has_password: true,
  linked_providers: [],
  status: "ACTIVE",
  avatar_url: null,
  default_address: null,
});

export interface Line {
  variant_id: string;
  quantity: number;
  selected: boolean;
  unavailable_reason?: string | null;
}

export function orderDto(overrides: Json = {}): Json {
  return {
    id: "00000000-0000-0000-0000-000000000004",
    number: "VX-04",
    status: "CONFIRMED",
    items: [
      {
        variant_id: "sku-1",
        sku: "SKU-1",
        product_name: "Sản phẩm sku-1",
        product_slug: "san-pham-1",
        color: "Đen",
        size: "M",
        image: "",
        unit_price: 1_450_000,
        quantity: 1,
        line_total: 1_450_000,
      },
    ],
    subtotal: 1_450_000,
    discount_amount: 0,
    shipping_fee: 0,
    total: 1_450_000,
    currency: "VND",
    recipient: { full_name: "Người nhận A", phone: "0911111111" },
    shipping_address: { province_name: "Đà Nẵng", ward_name: "Hòa Cường", street_address: "1 Bạch Đằng" },
    email: "buyer@example.test",
    created_at: "2026-12-30T00:00:00Z",
    payment_deadline: "2031-01-01T00:00:00Z",
    payment_method: "cod",
    payment_status: "PENDING",
    version: 1,
    history: [{ status: "CONFIRMED", at: "2026-12-30T00:00:00Z" }],
    checkout_eligible: false,
    cancel_eligible: false,
    cancel_pending: false,
    ...overrides,
  };
}

export function walletPage(items: Json[], total = items.length, page = 1) {
  return {
    items,
    total,
    page,
    page_size: 100,
    counts: { AVAILABLE: total, HELD: 0, USED: 0, EXPIRED: 0 },
  };
}

type Reply = { status?: number; json?: unknown; abort?: boolean };

export interface Shop {
  user: ReturnType<typeof customer> | null;
  carts: Record<string, { version: number; items: Line[] }>;
  calls: { method: string; path: string; body: Json | null; version?: string }[];
  /** Trả Reply để thay phản hồi mặc định. */
  intercept: (method: string, path: string, body: Json | null) => Reply | undefined | Promise<Reply | undefined>;
  soldOut: Set<string>;
  orders: Json[];
  called: (method: string, path: string) => Shop["calls"];
}

export async function mockShop(page: Page, userId: string | null = "khach-a"): Promise<Shop> {
  const state: Shop = {
    user: userId ? customer(userId) : null,
    carts: {},
    calls: [],
    intercept: () => undefined,
    soldOut: new Set(),
    orders: [],
    called: (method, path) => state.calls.filter((c) => c.method === method && c.path === path),
  };
  const cart = () => (state.carts[state.user!.id] ??= { version: 0, items: [] });
  const reasonFor = (line: Line) => (state.soldOut.has(line.variant_id) ? "OUT_OF_STOCK" : null);
  const render = (extra: Json = {}) => {
    const items = cart().items.map((line) => ({
      ...line,
      sku: line.variant_id.toUpperCase(),
      product_name: `Sản phẩm ${line.variant_id}`,
      product_slug: line.variant_id,
      color: "Đen",
      size: "M",
      image: "",
      unit_price: prices[line.variant_id],
      line_total: prices[line.variant_id] * line.quantity,
      unavailable_reason: reasonFor(line),
    }));
    return {
      version: cart().version,
      items,
      total_quantity: items.reduce((sum, item) => sum + item.quantity, 0),
      subtotal: items.reduce((sum, i) => sum + (i.selected && !i.unavailable_reason ? i.line_total : 0), 0),
      synced_variant_ids: [],
      rejected: [],
      ...extra,
    };
  };

  async function handleCart(method: string, path: string, body: Json | null, version?: string): Promise<Reply> {
    if (!state.user) return { status: 401, json: { code: "HTTP_401", message: "Chưa đăng nhập" } };
    const current = cart();
    if (method === "GET") return { json: render() };
    if (version !== String(current.version))
      return { status: 409, json: { code: "CART_VERSION_CONFLICT", message: "Giỏ đã đổi" } };
    const id = path.startsWith("/me/cart/items/") ? path.split("/").at(-1)! : "";
    const extra: Json = {};
    if (path === "/me/cart/merge") {
      extra.synced_variant_ids = [];
      extra.rejected = [];
      for (const item of body!.items as Line[]) {
        const old = current.items.find((l) => l.variant_id === item.variant_id);
        const quantity = Math.max(item.quantity, old?.quantity ?? 0);
        if (state.soldOut.has(item.variant_id)) {
          extra.rejected.push({ variant_id: item.variant_id, reason: "OUT_OF_STOCK" });
          continue;
        }
        if (old) old.quantity = quantity;
        else current.items.push({ variant_id: item.variant_id, quantity, selected: item.selected });
        extra.synced_variant_ids.push(item.variant_id);
      }
    } else if (path === "/me/cart/items") {
      if (state.soldOut.has(body!.variant_id))
        return { status: 409, json: { code: "OUT_OF_STOCK", message: "OUT_OF_STOCK" } };
      const old = current.items.find((l) => l.variant_id === body!.variant_id);
      if (old) old.quantity += body!.quantity;
      else current.items.push({ variant_id: body!.variant_id, quantity: body!.quantity, selected: true });
    } else if (path === "/me/cart/selection") {
      for (const line of current.items) line.selected = body!.selected && !reasonFor(line);
    } else if (id) {
      const line = current.items.find((l) => l.variant_id === id)!;
      if (method === "DELETE") current.items = current.items.filter((l) => l !== line);
      else Object.assign(line, body);
    } else if (method === "DELETE") current.items = [];
    current.version += 1;
    return { json: render(extra) };
  }

  async function reply(route: Route, value: Reply) {
    if (value.abort) return route.abort();
    return route.fulfill({ status: value.status ?? 200, json: value.json });
  }

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const method = request.method();
    const path = new URL(request.url()).pathname.replace("/api/v1", "");
    const body = request.postData() ? (request.postDataJSON() as Json) : null;
    const version = request.headers()["x-cart-version"];
    state.calls.push({ method, path, body, version });
    const custom = await state.intercept(method, path, body);
    if (custom) {
      // Mất phản hồi: máy chủ vẫn xử lý xong nhưng trình duyệt không nhận được.
      if (custom.abort && path.startsWith("/me/cart")) await handleCart(method, path, body, version);
      return reply(route, custom);
    }
    if (path === "/me")
      return reply(route, state.user ? { json: state.user } : { status: 401, json: { message: "Chưa đăng nhập" } });
    if (path === "/auth/logout") {
      state.user = null;
      return reply(route, { status: 204 });
    }
    if (path.startsWith("/me/cart")) return reply(route, await handleCart(method, path, body, version));
    if (path === "/me/addresses") return reply(route, { json: [address] });
    if (path === "/me/vouchers")
      return reply(route, { json: walletPage([]) });
    if (path === "/checkout/quote") {
      const lines = (body!.items as Line[]).map((item) => ({
        variant_id: item.variant_id,
        sku: item.variant_id.toUpperCase(),
        product_id: "p1",
        product_slug: item.variant_id,
        product_name: `Sản phẩm ${item.variant_id}`,
        color: "Đen",
        size: "M",
        image: "",
        unit_list_price: prices[item.variant_id],
        quantity: item.quantity,
        line_total: prices[item.variant_id] * item.quantity,
        in_stock: !state.soldOut.has(item.variant_id),
      }));
      const total = lines.reduce((sum, line) => sum + line.line_total, 0);
      return reply(route, {
        json: {
          lines,
          eligible_subtotal: total,
          subtotal: total,
          discount_amount: 0,
          shipping_fee: 0,
          total,
          currency: "VND",
          voucher_applied: false,
          voucher_reason: null,
          voucher_reason_code: null,
        },
      });
    }
    if (path === "/orders" && method === "POST") {
      const order = orderDto();
      state.orders.push(order);
      if (body!.cart_version !== undefined && body!.cart_version !== null) {
        const bought = new Set((body!.items as Line[]).map((l) => l.variant_id));
        cart().items = cart().items.filter((l) => !bought.has(l.variant_id));
        cart().version += 1;
      }
      return reply(route, { status: 201, json: order });
    }
    if (path === "/orders")
      return reply(route, { json: { items: state.orders, total: state.orders.length, page: 1, page_size: 5 } });
    const match = state.orders.find((order) => path === `/orders/${order.id}`);
    if (match) return reply(route, { json: match });
    if (path.startsWith("/orders/"))
      return reply(route, { status: 404, json: { code: "HTTP_404", message: "Không tìm thấy" } });
    return reply(route, { json: [] });
  });
  return state;
}
