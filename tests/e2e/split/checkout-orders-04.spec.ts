import { expect, test, type Page } from "@playwright/test";
import { walletPage } from "../fixtures/shopApi";

// Hai ca P0 của nhiệm vụ 04, chạy ở chế độ API với dữ liệu giả lập trong trình duyệt.
const shop = "http://127.0.0.1:5273";

type Json = Record<string, unknown>;

const book = (id: string, name: string, phone: string, street: string, isDefault = false) => ({
  id,
  recipient_name: name,
  recipient_phone: phone,
  address_line: street,
  province_code: "48",
  province_name: "Đà Nẵng",
  ward_code: "20200",
  ward_name: "Hòa Cường",
  is_default: isDefault,
});
const addressA = book("address-a", "Người nhận A", "0911111111", "1 Bạch Đằng", true);
const addressB = book("address-b", "Người nhận B", "0922222222", "1 Bạch Đằng");

const prices: Record<string, number> = { "sku-1": 1_450_000, "sku-2": 500_000 };

function quoteFor(body: Json, price = prices, reverse = false) {
  const lines = (body.items as { variant_id: string; quantity: number }[]).map((item) => ({
    variant_id: item.variant_id,
    sku: item.variant_id.toUpperCase(),
    product_id: "p1",
    product_slug: "mu-bao-hiem",
    product_name: `Sản phẩm ${item.variant_id}`,
    color: "Đen",
    size: "M",
    image: "",
    unit_list_price: price[item.variant_id],
    quantity: item.quantity,
    line_total: price[item.variant_id] * item.quantity,
    in_stock: true,
  }));
  const total = lines.reduce((sum, line) => sum + line.line_total, 0);
  return {
    lines: reverse ? [...lines].reverse() : lines,
    eligible_subtotal: total,
    subtotal: total,
    discount_amount: 0,
    shipping_fee: 0,
    total,
    currency: "VND",
    voucher_applied: false,
    voucher_reason: null,
    voucher_reason_code: null,
  };
}

const order = {
  id: "order-04",
  number: "VX-04",
  status: "CONFIRMED",
  items: [],
  subtotal: 1_450_000,
  discount_amount: 0,
  shipping_fee: 0,
  total: 1_450_000,
  currency: "VND",
  recipient: { full_name: "Người nhận A", phone: "0911111111" },
  shipping_address: { province_name: "Đà Nẵng", ward_name: "Hòa Cường", street_address: "1 Bạch Đằng" },
  email: "buyer04@example.test",
  created_at: "2026-12-30T00:00:00Z",
  payment_deadline: "2031-01-01T00:00:00Z",
  payment_method: "COD",
  payment_status: "PENDING",
  version: 1,
  history: [],
  checkout_eligible: false,
  cancel_eligible: false,
};

interface Mock {
  profilePhone: string;
  quotes: Json[];
  orders: Json[];
  addresses: ReturnType<typeof book>[];
  cart: { variant_id: string; quantity: number; selected: boolean }[];
  // Trả null thì dùng báo giá mặc định.
  onQuote: (body: Json, n: number) => Promise<{ status?: number; json: unknown } | null>;
  onOrder: (body: Json, n: number) => { status: number; json: unknown };
}

async function mockApi(page: Page, addresses = [addressA, addressB], profilePhone = "0900000000") {
  const mock: Mock = {
    profilePhone,
    quotes: [],
    orders: [],
    addresses: [...addresses],
    cart: [],
    onQuote: async () => null,
    onOrder: () => ({ status: 201, json: order }),
  };
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace("/api/v1", "");
    const post = request.method() === "POST";
    if (path === "/me")
      return route.fulfill({
        json: {
          id: "buyer-04",
          role: "CUSTOMER",
          username: "buyer04",
          full_name: "Người đặt",
          phone: mock.profilePhone,
          email: "buyer04@example.test",
          email_verified: true,
        },
      });
    if (path === "/me/addresses" && post) {
      const input = request.postDataJSON() as Json;
      const saved = book(
        "address-new",
        input.recipient_name as string,
        input.recipient_phone as string,
        input.address_line as string,
        true,
      );
      mock.addresses.push(saved);
      return route.fulfill({ status: 201, json: saved });
    }
    if (path === "/me/cart")
      return route.fulfill({ json: { version: 1, items: mock.cart, total_quantity: 0, subtotal: 0 } });
    if (path === "/me/addresses") return route.fulfill({ json: mock.addresses });
    if (path === "/locations")
      return route.fulfill({
        json: [{ code: "48", name: "Đà Nẵng", wards: [{ code: "20200", name: "Hòa Cường" }] }],
      });
    if (path === "/checkout/quote") {
      const body = request.postDataJSON() as Json;
      mock.quotes.push(body);
      const custom = await mock.onQuote(body, mock.quotes.length);
      return route.fulfill(custom ?? { json: quoteFor(body) });
    }
    if (path === "/orders" && post) {
      mock.orders.push(request.postDataJSON() as Json);
      return route.fulfill(mock.onOrder(mock.orders.at(-1)!, mock.orders.length));
    }
    if (path === `/orders/${order.id}`) return route.fulfill({ json: order });
    if (path === "/me/vouchers")
      return route.fulfill({ json: walletPage([]) });
    return route.fulfill({ json: [] });
  });
  return mock;
}

const card = (page: Page) => page.getByTestId("delivery-address");
const name = (page: Page) => page.getByLabel("Họ và tên người nhận");
const phone = (page: Page) => page.getByLabel("Số điện thoại", { exact: true });
const place = (page: Page) => page.locator("button[form=checkout-form]");
const picker = (page: Page) => page.getByRole("dialog", { name: "Chọn địa chỉ nhận hàng" });

async function open(page: Page, url = "/checkout?variant_id=sku-1&quantity=1") {
  await page.goto(shop + url);
  await page.getByRole("radio", { name: /COD/ }).check();
}

async function choose(page: Page, option: string) {
  await page.getByRole("button", { name: "Đổi", exact: true }).click();
  await picker(page).getByRole("radio", { name: new RegExp(option) }).check();
  await picker(page).getByRole("button", { name: "Dùng địa chỉ này" }).click();
}

async function expectRecipient(page: Page, value: typeof addressA) {
  await expect(name(page)).toHaveValue(value.recipient_name);
  await expect(phone(page)).toHaveValue(value.recipient_phone);
  for (const text of [value.recipient_name, value.recipient_phone, value.address_line])
    await expect(card(page)).toContainText(text);
}

test.describe("P0 đúng người nhận", () => {
  test("địa chỉ mặc định điền đủ người nhận và gửi address_id ở cả hai bước", async ({ page }) => {
    const mock = await mockApi(page);
    const version = "a".repeat(64);
    mock.onQuote = async (body) => ({ json: { ...quoteFor(body), address_version: version } });
    const owners: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && /\/api\/v1\/(checkout\/quote|orders)$/.test(request.url()))
        owners.push(request.headers()["x-expected-customer-id"]);
    });
    await open(page);
    await expectRecipient(page, addressA);
    await place(page).click();
    await expect.poll(() => mock.orders.length).toBe(1);
    expect(mock.orders[0].address_id).toBe("address-a");
    expect(mock.orders[0].address_version).toBe(version);
    expect(owners.length).toBeGreaterThanOrEqual(2);
    expect(new Set(owners)).toEqual(new Set(["buyer-04"]));
    expect(mock.orders[0]).not.toHaveProperty("recipient");
    expect(mock.orders[0]).not.toHaveProperty("shipping_address");
    expect(mock.quotes.at(-1)!.address_id).toBe("address-a");
  });

  for (const deleted of [false, true])
    test(`địa chỉ bị ${deleted ? "xóa" : "sửa"} lúc gửi đơn phải chọn và báo giá lại`, async ({ page }) => {
      const mock = await mockApi(page);
      const replacement = deleted ? addressB : { ...addressA, recipient_name: "Người nhận mới" };
      const oldVersion = "a".repeat(64);
      const newVersion = "b".repeat(64);
      mock.onQuote = async (body) => ({
        json: { ...quoteFor(body), address_version: mock.orders.length ? newVersion : oldVersion },
      });
      mock.onOrder = (_, n) => {
        if (n > 1) return { status: 201, json: order };
        mock.addresses = [replacement];
        return { status: 409, json: { code: "ADDRESS_CHANGED", message: "Địa chỉ đã đổi." } };
      };
      await open(page);
      await expectRecipient(page, addressA);
      await place(page).click();
      await expect(page.getByText(deleted ? /Địa chỉ đã chọn không còn/ : /Địa chỉ trong bản nháp/)).toBeVisible();
      await expect(place(page)).toBeDisabled();
      expect(mock.orders).toHaveLength(1);
      expect(mock.orders[0].address_version).toBe(oldVersion);
      await choose(page, replacement.recipient_name);
      await expectRecipient(page, replacement);
      await place(page).click();
      await expect.poll(() => mock.orders.length).toBe(2);
      expect(mock.orders[1]).toMatchObject({
        address_id: replacement.id, address_version: newVersion, payment_method: "COD",
      });
    });

  test("số nhận hàng lấy từ hồ sơ đổi ngay trước báo giá phải được xác nhận lại", async ({ page }) => {
    const mock = await mockApi(page, [{ ...addressA, recipient_phone: "" }]);
    mock.onQuote = async (body) => {
      if (body.address_id) mock.profilePhone = "0903456789";
      return { json: { ...quoteFor(body), address_version: "c".repeat(64) } };
    };
    await open(page);
    await expect(phone(page)).toHaveValue("0900000000");
    await place(page).click();
    await expect(page.getByText(/Địa chỉ trong bản nháp/)).toBeVisible();
    expect(mock.orders).toHaveLength(0);
    await choose(page, "Người nhận A");
    await expect(phone(page)).toHaveValue("0903456789");
    await place(page).click();
    await expect.poll(() => mock.orders.length).toBe(1);
    expect(mock.orders[0].address_id).toBe("address-a");
  });

  test("địa chỉ đầu tiên thêm tại checkout được dùng trọn bản ghi", async ({ page }) => {
    const mock = await mockApi(page, []);
    await open(page);
    await page.getByRole("button", { name: "+ Thêm địa chỉ" }).click();
    const form = page.getByRole("dialog", { name: "Thêm địa chỉ" });
    await form.getByLabel("Tên người nhận").fill("Người nhận A");
    await form.getByLabel("Số điện thoại người nhận").fill("0911111111");
    await form.getByLabel("Số nhà, đường").fill("1 Bạch Đằng");
    await form.getByLabel("Tỉnh/Thành phố", {exact:true}).fill("da nang");
  await form.getByLabel("Tỉnh/Thành phố", {exact:true}).press("ArrowDown");
  await form.getByLabel("Tỉnh/Thành phố", {exact:true}).press("Enter");
    await form.getByLabel("Phường/Xã", {exact:true}).fill("hoa cuong");
  await form.getByLabel("Phường/Xã", {exact:true}).press("ArrowDown");
  await form.getByLabel("Phường/Xã", {exact:true}).press("Enter");
    await form.getByRole("button", { name: "Lưu địa chỉ" }).click();
    await expectRecipient(page, addressA);
    await place(page).click();
    await expect.poll(() => mock.orders.length).toBe(1);
    expect(mock.orders[0].address_id).toBe("address-new");
    expect(mock.orders[0]).not.toHaveProperty("recipient");
  });

  test("A → B → A; bộ chọn phân biệt hai người cùng nhà; trả tiêu điểm", async ({ page }) => {
    const mock = await mockApi(page);
    await open(page);
    await choose(page, "Người nhận B");
    await expectRecipient(page, addressB);
    await choose(page, "Người nhận A");
    await expectRecipient(page, addressA);
    await choose(page, "Người nhận B");
    await expectRecipient(page, addressB);
    const change = page.getByRole("button", { name: "Đổi", exact: true });
    await change.focus();
    await page.keyboard.press("Enter");
    await expect(picker(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(change).toBeFocused();
    await place(page).click();
    await expect.poll(() => mock.orders.length).toBe(1);
    expect(mock.orders[0].address_id).toBe("address-b");
  });

  test("số đã sửa tay được giữ và gửi kèm địa chỉ nhập riêng", async ({ page }) => {
    const mock = await mockApi(page);
    await open(page);
    await expectRecipient(page, addressA);
    await phone(page).fill("0933333333");
    await expect(card(page)).toContainText("0933333333");
    await expect.poll(() => mock.quotes.at(-1)!.shipping_address).toBeTruthy();
    await place(page).click();
    await expect.poll(() => mock.orders.length).toBe(1);
    expect(mock.orders[0]).not.toHaveProperty("address_id");
    expect(mock.orders[0].recipient).toEqual({ full_name: "Người nhận A", phone: "0933333333" });
    expect(mock.orders[0].shipping_address).toMatchObject({ street_address: "1 Bạch Đằng" });
    expect(mock.quotes.at(-1)).not.toHaveProperty("address_id");
  });

  test("địa chỉ đang chọn bị xóa thì chặn đặt và cho chọn lại", async ({ page }) => {
    const mock = await mockApi(page);
    await page.clock.install();
    await open(page);
    await choose(page, "Người nhận B");
    await expectRecipient(page, addressB);
    mock.addresses = [addressA];
    // Dữ liệu cũ sau 30 giây; quay lại tab thì danh sách được tải lại.
    await page.clock.fastForward(31_000);
    await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
    await expect(page.getByText("Địa chỉ đã chọn không còn")).toBeVisible();
    await expect(place(page)).toBeDisabled();
    await expect(name(page)).toHaveValue("Người nhận B");
    await choose(page, "Người nhận A");
    await expectRecipient(page, addressA);
    await expect(place(page)).toBeEnabled();
  });
});

for (const [label, savedPhone] of [
  ["thiếu số", ""],
  ["có số máy chủ không nhận", "0201234567"],
] as const)
  test(`địa chỉ đã lưu ${label} không làm hỏng báo giá và cho sửa tại chỗ`, async ({ page }) => {
    const incomplete = { ...addressA, recipient_phone: savedPhone };
    const mock = await mockApi(page, [incomplete], "");
    // Máy chủ kiểm người nhận của bản ghi ngay ở bước báo giá.
    mock.onQuote = async (body) =>
      body.address_id
        ? { status: 422, json: { code: "HTTP_422", message: "INVALID_SAVED_ADDRESS" } }
        : null;
    await open(page);
    await expect(page.getByRole("region", { name: "Đơn hàng của bạn" })).toContainText("1.450.000");
    await expect(name(page)).toHaveValue("Người nhận A");
    await phone(page).fill(savedPhone);
    await place(page).click();
    await expect(phone(page)).toBeFocused();
    expect(mock.orders).toHaveLength(0);
    await phone(page).fill("0933333333");
    await place(page).click();
    await expect.poll(() => mock.orders.length).toBe(1);
    expect(mock.orders[0].recipient).toEqual({ full_name: "Người nhận A", phone: "0933333333" });
  });

test.describe("P0 chặn gửi tổng cũ", () => {
  const conflict = { status: 409, json: { code: "PRICE_CHANGED", message: "Giá sản phẩm đã đổi" } };
  const newPrices = { ...prices, "sku-1": 1_590_000 };
  const summary = (page: Page) => page.getByRole("region", { name: "Đơn hàng của bạn" });

  async function hammer(page: Page) {
    for (let i = 0; i < 3; i += 1) {
      await place(page).click({ force: true });
      await phone(page).press("Enter");
    }
  }

  test("khóa nút và Enter đến khi có giá mới và khách xác nhận lại", async ({ page }) => {
    const mock = await mockApi(page);
    let conflicted = false;
    let release = () => {};
    mock.onOrder = () => {
      if (conflicted) return { status: 201, json: order };
      conflicted = true;
      return conflict;
    };
    mock.onQuote = async (body) => {
      if (!conflicted) return null;
      await new Promise<void>((resolve) => (release = resolve));
      return { json: quoteFor(body, newPrices) };
    };
    await open(page);
    await expectRecipient(page, addressA);
    await place(page).click();
    await expect(place(page)).toHaveText("Đang cập nhật giá");
    await expect(place(page)).toBeDisabled();
    await hammer(page);
    expect(mock.orders).toHaveLength(1);
    await expect(summary(page)).toContainText("1.450.000");
    release();
    await expect(place(page)).toHaveText("Xác nhận giá mới và đặt hàng");
    await expect(summary(page)).toContainText("1.590.000");
    await expect(summary(page)).toContainText(/Tăng\s+140\.000/);
    expect(mock.orders).toHaveLength(1);
    await place(page).click();
    await expect.poll(() => mock.orders.length).toBe(2);
    expect(mock.orders[1].expected_total).toBe(1_590_000);
  });

  test("tải giá mới lỗi thì giữ biểu mẫu, chặn đặt và cho thử lại", async ({ page }) => {
    const mock = await mockApi(page);
    let broken = false;
    let conflicted = false;
    mock.onOrder = () => {
      broken = conflicted = true;
      return conflict;
    };
    mock.onQuote = async (body) => {
      if (broken) return { status: 503, json: { code: "UNAVAILABLE", message: "Tạm lỗi" } };
      return conflicted ? { json: quoteFor(body, newPrices) } : null;
    };
    await open(page);
    await expectRecipient(page, addressA);
    await place(page).click();
    const retry = page.getByRole("button", { name: "Thử lại", exact: true });
    await expect(retry).toBeVisible({ timeout: 30_000 });
    await expect(name(page)).toHaveValue("Người nhận A");
    await expect(place(page)).toBeDisabled();
    await hammer(page);
    expect(mock.orders).toHaveLength(1);
    broken = false;
    await retry.click();
    await expect(place(page)).toHaveText("Xác nhận giá mới và đặt hàng");
    await expect(summary(page)).toContainText("1.590.000");
    expect(mock.orders).toHaveLength(1);
  });

  test("giá cũ, giá mới và dòng đặt ghép theo variant_id khi đảo thứ tự", async ({ page }) => {
    const mock = await mockApi(page);
    let conflicted = false;
    mock.onOrder = () => {
      if (conflicted) return { status: 201, json: order };
      conflicted = true;
      return conflict;
    };
    mock.onQuote = async (body) =>
      conflicted ? { json: quoteFor(body, newPrices, true) } : null;
    mock.cart = [
      { variant_id: "sku-1", quantity: 1, selected: true },
      { variant_id: "sku-2", quantity: 1, selected: true },
    ];
    await open(page, "/checkout");
    await expectRecipient(page, addressA);
    await place(page).click();
    await expect(place(page)).toHaveText("Xác nhận giá mới và đặt hàng");
    const changedLine = summary(page).getByRole("listitem").filter({ hasText: "sku-1" });
    await expect(changedLine.locator("del")).toContainText("1.450.000");
    await expect(changedLine).toContainText("1.590.000");
    const sameLine = summary(page).getByRole("listitem").filter({ hasText: "sku-2" });
    await expect(sameLine.locator("del")).toHaveCount(0);
    await place(page).click();
    await expect.poll(() => mock.orders.length).toBe(2);
    expect(mock.orders[1].items).toEqual([
      { variant_id: "sku-1", quantity: 1, expected_unit_price: 1_590_000 },
      { variant_id: "sku-2", quantity: 1, expected_unit_price: 500_000 },
    ]);
  });
});

test("A → B đổi nhanh, báo giá của A về sau B thì bị bỏ", async ({ page }) => {
  const addressC = book("address-c", "Người nhận C", "0933333333", "3 Lê Lợi", true);
  const mock = await mockApi(page, [addressC, { ...addressA, is_default: false }, addressB]);
  const unit: Record<string, number> = { "address-a": 1_500_000, "address-b": 1_600_000 };
  let release!: () => void;
  const lateA = new Promise<void>((resolve) => (release = resolve));
  let answeredA = false;
  mock.onQuote = async (body) => {
    const id = body.address_id as string;
    if (id === "address-a") {
      await lateA;
      answeredA = true;
    }
    return { json: quoteFor(body, { ...prices, "sku-1": unit[id] ?? prices["sku-1"] }) };
  };
  await open(page);
  await expectRecipient(page, addressC);
  await choose(page, "Người nhận A");
  await expect.poll(() => mock.quotes.filter((q) => q.address_id === "address-a").length).toBe(1);
  await choose(page, "Người nhận B");
  const summary = page.getByRole("region", { name: "Đơn hàng của bạn" });
  await expect(summary).toContainText("1.600.000");
  release();
  await expect.poll(() => answeredA).toBe(true);
  await page.waitForTimeout(500);
  await expect(summary).toContainText("1.600.000");
  await expect(summary).not.toContainText("1.500.000");
  await expectRecipient(page, addressB);
  await place(page).click();
  await expect.poll(() => mock.orders.length).toBe(1);
  expect(mock.orders[0]).toMatchObject({ address_id: "address-b", expected_total: 1_600_000 });
});

test("nút Đổi mở được bằng bàn phím, đóng xong trả tiêu điểm", async ({ page }) => {
  await mockApi(page);
  await open(page);
  const change = page.getByRole("button", { name: "Đổi", exact: true });
  await change.focus();
  await page.keyboard.press("Enter");
  await expect(picker(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(picker(page)).toBeHidden();
  await expect(change).toBeFocused();
});
