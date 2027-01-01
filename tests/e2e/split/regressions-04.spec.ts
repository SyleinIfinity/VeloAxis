import { expect, test, type Page } from "@playwright/test";
import { address, customer, mockShop, orderDto, prices, shop, walletPage, type Json, type Shop } from "../fixtures/shopApi";

// Hồi quy cho các lỗi review PR #38 (nhiệm vụ 04), chế độ API.
const id = "00000000-0000-0000-0000-000000000004";
const buyNow = `${shop}/checkout?variant_id=sku-1&quantity=1`;
const place = (page: Page) => page.locator("button[form=checkout-form]");
const name = (page: Page) => page.getByLabel("Họ và tên người nhận");
const card = (page: Page) => page.getByTestId("delivery-address");
const returnToTab = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));

function gate() {
  let open!: () => void;
  const wait = new Promise<void>((resolve) => (open = resolve));
  return { wait, open };
}

async function checkout(page: Page, state: Shop) {
  await page.goto(buyNow);
  await page.getByRole("radio", { name: /COD/ }).check();
  await expect(place(page)).toBeEnabled();
  return state;
}

test.describe("đổi tài khoản ở tab khác", () => {
  const addressB = { ...address, id: "address-b", recipient_name: "Người nhận B", address_line: "2 Lê Lợi" };

  async function start(page: Page, book: () => Json | undefined = () => ({ json: [addressB] })) {
    const state = await mockShop(page);
    state.intercept = (_m, path) =>
      path === "/me/addresses" && state.user?.id === "khach-b" ? book() : undefined;
    await checkout(page, state);
    await name(page).fill("A đã sửa tay");
    return state;
  }
  const noDataOfA = async (page: Page, state: Shop, from: number) => {
    const sent = JSON.stringify(state.calls.slice(from).filter((c) => c.method === "POST"));
    expect(sent).not.toContain("A đã sửa tay");
    expect(sent).not.toContain("address-a");
    await expect(page.getByText("A đã sửa tay")).toHaveCount(0);
  };

  for (const [label, later] of [["trong 30 giây", 0], ["sau 30 giây", 31_000]] as const)
    test(`${label}: quay lại tab thì form thành của B`, async ({ page }) => {
      await page.clock.install();
      const state = await start(page);
      state.user = customer("khach-b");
      if (later) await page.clock.fastForward(later);
      const from = state.calls.length;
      await returnToTab(page);
      await expect(name(page)).toHaveValue("Người nhận B");
      await noDataOfA(page, state, from);
      expect(state.called("POST", "/orders")).toHaveLength(0);
    });

  test("chưa kịp nhận biết thì bấm đặt cũng không tạo đơn bằng dữ liệu của A", async ({ page }) => {
    const state = await start(page);
    state.user = customer("khach-b");
    const from = state.calls.length;
    await place(page).click();
    await expect(name(page)).toHaveValue("Người nhận B");
    await noDataOfA(page, state, from);
    expect(state.called("POST", "/orders")).toHaveLength(0);
  });

  test("sổ địa chỉ của B lỗi 503 thì khóa đặt, không dùng địa chỉ của A", async ({ page }) => {
    const state = await start(page, () => ({ status: 503, json: { message: "Tạm lỗi" } }));
    state.user = customer("khach-b");
    await returnToTab(page);
    await expect(page.getByText("Chưa tải được địa chỉ.")).toBeVisible();
    await expect(place(page)).toBeDisabled();
    await expect(page.getByText("1 Bạch Đằng")).toHaveCount(0);
    expect(state.called("POST", "/orders")).toHaveLength(0);
  });
});

test.describe("địa chỉ đổi nội dung nhưng giữ ID", () => {
  const edited = {
    ...address,
    recipient_name: "Người nhận mới",
    recipient_phone: "0922222222",
    address_line: "9 Trần Phú",
  };

  async function start(page: Page) {
    const state = await mockShop(page);
    const book = { list: [address] as Json[] };
    state.intercept = (_m, path) => (path === "/me/addresses" ? { json: book.list } : undefined);
    await checkout(page, state);
    return { state, book };
  }
  async function confirm(page: Page) {
    await page.getByRole("button", { name: "Đổi", exact: true }).click();
    const picker = page.getByRole("dialog", { name: "Chọn địa chỉ nhận hàng" });
    await picker.getByRole("radio").first().check();
    await picker.getByRole("button", { name: "Dùng địa chỉ này" }).click();
  }
  async function expectConfirmedOrder(page: Page, state: Shop) {
    for (const text of [edited.recipient_name, edited.recipient_phone, edited.address_line])
      await expect(card(page)).toContainText(text);
    await expect(name(page)).toHaveValue(edited.recipient_name);
    await expect(place(page)).toBeEnabled();
    await place(page).click();
    await expect.poll(() => state.called("POST", "/orders").length).toBe(1);
    expect(state.called("POST", "/orders")[0].body!.address_id).toBe("address-a");
  }

  test("sổ chưa làm mới: chặn gửi, yêu cầu xác nhận lại rồi báo giá lại", async ({ page }) => {
    const { state, book } = await start(page);
    book.list = [edited];
    await place(page).click();
    await expect(page.getByText("Địa chỉ đã được thay đổi")).toBeVisible();
    await expect(place(page)).toBeDisabled();
    expect(state.called("POST", "/orders")).toHaveLength(0);
    const quotes = state.called("POST", "/checkout/quote").length;
    await confirm(page);
    await expect.poll(() => state.called("POST", "/checkout/quote").length).toBeGreaterThan(quotes);
    await expectConfirmedOrder(page, state);
  });

  test("sổ đã làm mới: chọn lại cùng ID lấy nội dung mới", async ({ page }) => {
    await page.clock.install();
    const { state, book } = await start(page);
    book.list = [edited];
    await page.clock.fastForward(31_000);
    await returnToTab(page);
    await expect(page.getByText("Địa chỉ đã được thay đổi")).toBeVisible();
    await expect(place(page)).toBeDisabled();
    await confirm(page);
    await expectConfirmedOrder(page, state);
  });

  test("địa chỉ bị bác rồi được sửa đúng: chọn lại cùng ID thì đặt được", async ({ page }) => {
    const state = await mockShop(page);
    const book = { list: [address] as Json[], broken: true };
    state.intercept = (_m, path, body) => {
      if (path === "/me/addresses") return { json: book.list };
      if (path === "/checkout/quote" && body!.address_id && book.broken)
        return { status: 422, json: { code: "HTTP_422", message: "INVALID_SAVED_ADDRESS" } };
      return undefined;
    };
    await page.clock.install();
    await page.goto(buyNow);
    await page.getByRole("radio", { name: /COD/ }).check();
    await expect(page.getByText("Địa chỉ này không còn hợp lệ")).toBeVisible();
    await expect(place(page)).toBeDisabled();
    book.broken = false;
    book.list = [edited];
    await page.clock.fastForward(31_000);
    await returnToTab(page);
    await expect(page.getByText("Địa chỉ đã được thay đổi")).toBeVisible();
    await confirm(page);
    await expectConfirmedOrder(page, state);
  });

  test("bị xóa trước khi gửi: nạp lại sổ và khóa nút", async ({ page }) => {
    const { state, book } = await start(page);
    book.list = [];
    await place(page).click();
    await expect(page.getByText("Địa chỉ đã chọn không còn")).toBeVisible();
    await expect(place(page)).toBeDisabled();
    expect(state.called("POST", "/orders")).toHaveLength(0);
  });

  test("API trả 404 địa chỉ khi tạo đơn: nạp lại sổ và khóa nút", async ({ page }) => {
    const { state, book } = await start(page);
    state.intercept = (method, path) => {
      if (path === "/me/addresses") return { json: book.list };
      if (path !== "/orders" || method !== "POST") return undefined;
      book.list = [];
      return { status: 404, json: { code: "HTTP_404", message: "Không tìm thấy địa chỉ." } };
    };
    await place(page).click();
    await expect(page.getByText("Địa chỉ đã chọn không còn")).toBeVisible();
    await expect(place(page)).toBeDisabled();
  });
});

test.describe("thêm hàng khi đang xác minh phiên", () => {
  const product = {
    id: "p2", slug: "phu-kien", name: "Phụ kiện B", kind: "ACCESSORY", category: "c", category_name: "c",
    brand: "b", primary_image: "", images: [], specs: {}, description: "",
    variants: [{ id: "sku-2", color: "Đen", size: "M", list_price: prices["sku-2"], in_stock: true, image: "", option_values: {} }],
  };

  for (const [session, userId] of [["khách", null], ["đã đăng nhập", "khach-a"]] as const)
    for (const [screen, path, button] of [
      ["nút thêm nhanh", "/products", "Thêm Phụ kiện B vào giỏ"],
      ["trang chi tiết", "/products/phu-kien", "Thêm vào giỏ"],
    ] as const)
      test(`${session}, ${screen}: giữ đủ hàng cũ và hàng mới`, async ({ page }) => {
        const state = await mockShop(page, userId);
        const me = gate();
        state.intercept = async (_m, url) => {
          if (url === "/me") await me.wait;
          if (url === "/products") return { json: { items: [product], total: 1, page: 1, page_size: 12 } };
          if (url === "/products/phu-kien") return { json: product };
          if (url === "/variants") return { json: [product] };
          if (url === "/categories" || url === "/brands") return { json: [] };
          return undefined;
        };
        await page.addInitScript(() => {
          if (sessionStorage.getItem("seeded")) return;
          sessionStorage.setItem("seeded", "1");
          localStorage.setItem("veloaxis.cart", JSON.stringify([{ variant_id: "sku-1", quantity: 2, selected: true }]));
        });
        await page.goto(shop + path);
        await page.getByRole("button", { name: button }).click();
        me.open();
        await expect(page.getByRole("button", { name: "Giỏ hàng, 3 sản phẩm", includeHidden: true })).toBeAttached();
        await page.waitForTimeout(500);
        const lines = userId
          ? state.carts[userId].items
          : await page.evaluate(() => JSON.parse(localStorage.getItem("veloaxis.cart")!));
        expect(lines.map((l: Json) => [l.variant_id, l.quantity]).sort()).toEqual([["sku-1", 2], ["sku-2", 1]]);
      });
});

for (const code of ["VOUCHER_HELD", "VOUCHER_UNAVAILABLE"])
  test(`${code}: báo giá cũ hết hiệu lực đến khi bỏ mã`, async ({ page }) => {
    const state = await mockShop(page);
    const wallet = gate();
    let refused = false;
    state.intercept = async (method, path, body) => {
      if (path === "/me/vouchers") {
        if (refused) await wallet.wait;
        return {
          json: walletPage([{
              id: "v1", voucher_code: "V1", release_id: "r1", title: "Mã 1", channel: "PUBLIC", status: "AVAILABLE",
              starts_at: "2026-01-01T00:00:00Z", expires_at: "2031-01-01T00:00:00Z", order_id: null,
              rule: { discount_type: "FIXED", discount_value: 100_000, min_spend_amount: 0, max_discount_amount: null },
              scope: { scope_type: "ALL", scope_ids: [], items: [] },
            }]),
        };
      }
      if (path === "/checkout/quote") {
        const discount = body!.voucher_id ? 100_000 : 0;
        return {
          json: {
            lines: [{
              variant_id: "sku-1", sku: "SKU", product_id: "p", product_slug: "p", product_name: "Sản phẩm",
              color: null, size: null, image: null, unit_list_price: 1_450_000, quantity: 1, line_total: 1_450_000,
              in_stock: true,
            }],
            eligible_subtotal: 1_450_000, subtotal: 1_450_000, discount_amount: discount, shipping_fee: 0,
            total: 1_450_000 - discount, currency: "VND", voucher_applied: discount > 0,
            voucher_reason: null, voucher_reason_code: null,
          },
        };
      }
      if (path === "/orders" && method === "POST") {
        if (!body!.voucher_id) return undefined;
        refused = true;
        return { status: 409, json: { code, message: code } };
      }
      return undefined;
    };
    await checkout(page, state);
    await page.getByLabel("Chọn voucher trong ví").selectOption("v1");
    const summary = page.getByRole("region", { name: "Đơn hàng của bạn" });
    await expect(summary).toContainText("1.350.000");
    await expect(place(page)).toBeEnabled();
    await place(page).click();
    await expect(summary).toContainText("Voucher đã chọn không còn hợp lệ");
    await expect(place(page)).toBeDisabled();
    await page.getByLabel("Số điện thoại", { exact: true }).press("Enter");
    wallet.open();
    await page.waitForTimeout(500);
    await expect(place(page)).toBeDisabled();
    expect(state.called("POST", "/orders")).toHaveLength(1);
    await page.getByLabel("Chọn voucher trong ví").selectOption("");
    await expect(summary).not.toContainText("1.350.000");
    await expect(place(page)).toBeEnabled();
    await place(page).click();
    await expect.poll(() => state.called("POST", "/orders").length).toBe(2);
    expect(state.called("POST", "/orders")[1].body!.expected_total).toBe(1_450_000);
  });

test.describe("link Stripe đến muộn", () => {
  const stripe = (overrides: Json = {}) =>
    orderDto({
      status: "PENDING_PAYMENT", payment_method: "stripe", payment_status: "PENDING",
      checkout_eligible: true, cancel_eligible: true,
      history: [{ status: "PENDING_PAYMENT", at: "2026-12-30T00:00:00Z" }],
      ...overrides,
    });
  const late = [
    ["quá hạn thanh toán", { payment_deadline: "2020-01-01T00:00:00Z" }],
    ["đang xử lý", { payment_status: "PROCESSING", checkout_eligible: false }],
  ] as const;

  async function watch(page: Page, after: Json) {
    const state = await mockShop(page);
    state.orders = [stripe()];
    const visits: string[] = [];
    await page.route("https://checkout.stripe.com/**", (route) => {
      visits.push(route.request().url());
      return route.fulfill({ contentType: "text/html", body: "stripe" });
    });
    state.intercept = (method, path) => {
      if (path === "/orders" && method === "POST") return { status: 201, json: stripe() };
      if (path !== `/orders/${id}/checkout`) return undefined;
      state.orders = [stripe(after)];
      return { json: { payment_id: "p1", status: "PENDING", checkout_url: "https://checkout.stripe.com/c/pay/b" } };
    };
    return { state, visits };
  }

  for (const [reason, after] of late) {
    for (const [screen, url, button] of [
      ["danh sách", "/account/orders", "Thanh toán"],
      ["chi tiết", `/account/orders/${id}`, "Tiếp tục thanh toán"],
      ["trang kết quả", `/checkout/result/${id}`, "Thanh toán lại"],
    ] as const)
      test(`${screen}, ${reason}: không chuyển trang, bỏ nút thanh toán`, async ({ page }) => {
        const { state, visits } = await watch(page, after);
        await page.goto(shop + url);
        const pay = page.getByRole("button", { name: button, exact: true });
        await pay.click();
        await expect(pay).toHaveCount(0);
        expect(state.called("POST", `/orders/${id}/checkout`)).toHaveLength(1);
        expect(visits).toHaveLength(0);
      });

    test(`ngay sau khi đặt, ${reason}: không chuyển trang, sang trạng thái đơn`, async ({ page }) => {
      const { state, visits } = await watch(page, after);
      await page.goto(buyNow);
      await page.getByRole("radio", { name: /Stripe/ }).check();
      await place(page).click();
      await expect(page).toHaveURL(`${shop}/checkout/result/${id}`);
      await page.waitForTimeout(300);
      expect(state.called("POST", `/orders/${id}/checkout`)).toHaveLength(1);
      expect(visits).toHaveLength(0);
    });
  }
});

test.describe("bấm tăng số lượng liên tiếp", () => {
  async function start(page: Page, rejectSecond: boolean) {
    const state = await mockShop(page);
    state.carts["khach-a"] = { version: 1, items: [{ variant_id: "sku-1", quantity: 1, selected: true }] };
    let patches = 0;
    state.intercept = async (method) => {
      if (method !== "PATCH") return undefined;
      patches += 1;
      const second = patches === 2;
      await new Promise((resolve) => setTimeout(resolve, 400));
      return rejectSecond && second ? { status: 409, json: { code: "OUT_OF_STOCK", message: "OUT_OF_STOCK" } } : undefined;
    };
    await page.goto(shop + "/");
    await page.getByRole("button", { name: "Giỏ hàng, 1 sản phẩm" }).click();
    const drawer = page.getByRole("dialog", { name: "Giỏ hàng" });
    const plus = drawer.getByRole("button", { name: "Tăng số lượng Sản phẩm sku-1" });
    await plus.click();
    await plus.click();
    await expect.poll(() => patches).toBe(2);
    return { state, drawer };
  }

  for (const [label, reject, quantity, subtotal] of [
    ["1 lên 3", false, 3, "4.350.000"],
    ["máy chủ từ chối lần hai", true, 2, "2.900.000"],
  ] as const)
    test(label, async ({ page }) => {
      const { state, drawer } = await start(page, reject);
      await expect(drawer.locator(".cart-lines output")).toHaveText(String(quantity));
      await expect(drawer.locator(".cart-totals")).toContainText(subtotal);
      await expect(page.getByRole("button", { name: `Giỏ hàng, ${quantity} sản phẩm`, includeHidden: true })).toBeAttached();
      if (reject) await expect(drawer).toContainText("Không đủ hàng");
      expect(state.carts["khach-a"].items[0].quantity).toBe(quantity);
    });
});

// Đợt review thứ hai của PR #38.
const addressOfB = { ...address, id: "address-b", recipient_name: "Người nhận B", recipient_phone: "0922222222", address_line: "2 Lê Lợi" };
const changedRecord = { ...address, recipient_name: "Người nhận mới", recipient_phone: "0933333333", address_line: "9 Trần Phú" };

async function reselect(page: Page) {
  await page.getByRole("button", { name: "Đổi", exact: true }).click();
  const picker = page.getByRole("dialog", { name: "Chọn địa chỉ nhận hàng" });
  await picker.getByRole("radio").first().check();
  await picker.getByRole("button", { name: "Dùng địa chỉ này" }).click();
}

for (const [label, finalCheckFails] of [["xác minh cuối ra B", false], ["xác minh cuối bị lỗi", true]] as const)
  test(`đổi tài khoản lúc đang đọc sổ địa chỉ, ${label}: không tạo đơn`, async ({ page }) => {
    const state = await mockShop(page);
    const book = gate();
    let hold = false;
    let broken = false;
    state.intercept = async (_m, path) => {
      if (path === "/me" && broken) return { status: 503, json: { message: "Tạm lỗi" } };
      if (path !== "/me/addresses") return undefined;
      if (hold) {
        hold = false;
        await book.wait;
        return { json: [address] };
      }
      return state.user?.id === "khach-b" ? { json: [addressOfB] } : undefined;
    };
    await checkout(page, state);
    await name(page).fill("A đã sửa tay");
    await expect(place(page)).toBeEnabled();
    hold = true;
    await place(page).click();
    await expect.poll(() => hold).toBe(false);
    state.user = customer("khach-b");
    broken = finalCheckFails;
    book.open();
    if (finalCheckFails) await expect(page.getByText("Chưa kiểm tra được tài khoản")).toBeVisible();
    else await expect(name(page)).toHaveValue("Người nhận B");
    await page.waitForTimeout(300);
    expect(state.called("POST", "/orders")).toHaveLength(0);
    if (finalCheckFails) return;
    await page.getByRole("radio", { name: /COD/ }).check();
    await place(page).click();
    await expect.poll(() => state.called("POST", "/orders").length).toBe(1);
    expect(state.called("POST", "/orders")[0].body!.address_id).toBe("address-b");
  });

test.describe("F5 khôi phục bản nháp", () => {
  async function start(page: Page) {
    const state = await mockShop(page);
    const book = { list: [address] as Json[] };
    state.intercept = (_m, path) => (path === "/me/addresses" ? { json: book.list } : undefined);
    await checkout(page, state);
    return { state, book };
  }
  async function mustReconfirm(page: Page, state: Shop) {
    await expect(page.getByText("Địa chỉ trong bản nháp đã thay đổi")).toBeVisible();
    await expect(place(page)).toBeDisabled();
    await expect(card(page)).not.toContainText("9 Trần Phú");
    await page.getByLabel("Số điện thoại", { exact: true }).press("Enter");
    expect(state.called("POST", "/orders")).toHaveLength(0);
    await reselect(page);
    for (const text of ["Người nhận mới", "0933333333", "9 Trần Phú"]) await expect(card(page)).toContainText(text);
    await expect(name(page)).toHaveValue("Người nhận mới");
    await expect(place(page)).toBeEnabled();
    await place(page).click();
    await expect.poll(() => state.called("POST", "/orders").length).toBe(1);
    expect(state.called("POST", "/orders")[0].body!.address_id).toBe("address-a");
  }

  test("bản ghi đổi dưới cùng ID: phải chọn lại", async ({ page }) => {
    const { state, book } = await start(page);
    book.list = [changedRecord];
    await page.reload();
    await mustReconfirm(page, state);
  });

  test("đổi phương thức lúc chưa chọn lại rồi F5 vẫn phải chọn lại", async ({ page }) => {
    const { state, book } = await start(page);
    book.list = [changedRecord];
    await page.reload();
    await expect(page.getByText("Địa chỉ trong bản nháp đã thay đổi")).toBeVisible();
    await page.getByRole("radio", { name: /Stripe/ }).check();
    await page.getByRole("radio", { name: /COD/ }).check();
    await page.reload();
    await mustReconfirm(page, state);
  });

  test("bản nháp cũ thiếu dữ liệu đối chiếu: phải chọn lại", async ({ page }) => {
    const { state, book } = await start(page);
    await page.evaluate(() => {
      const drafts = JSON.parse(sessionStorage.getItem("veloaxis.checkout.draft")!);
      for (const draft of Object.values<Record<string, string>>(drafts)) delete draft.record;
      sessionStorage.setItem("veloaxis.checkout.draft", JSON.stringify(drafts));
    });
    book.list = [changedRecord];
    await page.reload();
    await mustReconfirm(page, state);
  });

  test("bản ghi không đổi: giữ số khách nhập tay", async ({ page }) => {
    const { state } = await start(page);
    await page.getByLabel("Số điện thoại", { exact: true }).fill("0944444444");
    await page.getByRole("radio", { name: /Stripe/ }).check();
    await page.getByRole("radio", { name: /COD/ }).check();
    await page.reload();
    await expect(page.getByLabel("Số điện thoại", { exact: true })).toHaveValue("0944444444");
    await expect(place(page)).toBeEnabled();
    await place(page).click();
    await expect.poll(() => state.called("POST", "/orders").length).toBe(1);
    expect(state.called("POST", "/orders")[0].body!.recipient).toEqual({ full_name: "Người nhận A", phone: "0944444444" });
  });
});

test.describe("khóa biểu mẫu khi đang gửi", () => {
  async function expectLocked(page: Page) {
    for (const label of ["Họ và tên người nhận", "Số điện thoại"])
      await expect(page.getByLabel(label, { exact: true })).not.toBeEditable();
    await expect(page.getByRole("radio", { name: /Stripe/ })).toBeDisabled();
    await expect(page.getByRole("radio", { name: /COD/ })).toBeDisabled();
    await expect(page.getByLabel("Chọn voucher trong ví")).toBeDisabled();
    await expect(page.getByRole("button", { name: "Đổi", exact: true })).toHaveCount(0);
  }

  test("giữ khóa qua bước kiểm tra và bước tạo đơn", async ({ page }) => {
    const state = await mockShop(page);
    const book = gate();
    const order = gate();
    let hold = false;
    state.intercept = async (method, path) => {
      if (path === "/me/addresses" && hold) await book.wait;
      if (path === "/orders" && method === "POST") await order.wait;
      return undefined;
    };
    await checkout(page, state);
    hold = true;
    const quotes = state.called("POST", "/checkout/quote").length;
    await place(page).click();
    for (const release of [book.open, order.open]) {
      await expectLocked(page);
      await name(page).press("End");
      await page.keyboard.type("x");
      await page.keyboard.press("Enter");
      await page.getByRole("radio", { name: /Stripe/ }).click({ force: true });
      await expect(name(page)).toHaveValue("Người nhận A");
      await expect(page.getByRole("radio", { name: /COD/ })).toBeChecked();
      release();
      if (release === book.open) await expect.poll(() => state.called("POST", "/orders").length).toBe(1);
    }
    await expect(page).toHaveURL(/checkout\/result\//);
    expect(state.called("POST", "/orders")).toHaveLength(1);
    expect(state.called("POST", "/checkout/quote")).toHaveLength(quotes);
  });

  test("kiểm tra lỗi thì mở lại biểu mẫu, giữ dữ liệu", async ({ page }) => {
    const state = await mockShop(page);
    let broken = false;
    state.intercept = (_m, path) =>
      path === "/me/addresses" && broken ? { status: 503, json: { message: "Tạm lỗi" } } : undefined;
    await checkout(page, state);
    await name(page).fill("Tên nhập tay");
    await expect(place(page)).toBeEnabled();
    broken = true;
    await place(page).click();
    await expect(page.getByText("Chưa kiểm tra được tài khoản")).toBeVisible();
    await expect(name(page)).toBeEditable();
    await expect(name(page)).toHaveValue("Tên nhập tay");
    await expect(page.getByRole("radio", { name: /Stripe/ })).toBeEnabled();
    expect(state.called("POST", "/orders")).toHaveLength(0);
  });
});

test.describe("link Stripe về sau khi khách rời màn hình", () => {
  const stripe = () =>
    orderDto({
      status: "PENDING_PAYMENT", payment_method: "stripe", payment_status: "PENDING",
      checkout_eligible: true, cancel_eligible: true,
      history: [{ status: "PENDING_PAYMENT", at: "2026-12-30T00:00:00Z" }],
    });

  async function watch(page: Page) {
    const state = await mockShop(page);
    state.orders = [stripe()];
    const visits: string[] = [];
    const link = gate();
    await page.route("https://checkout.stripe.com/**", (route) => {
      visits.push(route.request().url());
      return route.fulfill({ contentType: "text/html", body: "stripe" });
    });
    state.intercept = async (method, path) => {
      if (path === "/orders" && method === "POST") return { status: 201, json: stripe() };
      if (path !== `/orders/${id}/checkout`) return undefined;
      await link.wait;
      return { json: { payment_id: "p1", status: "PENDING", checkout_url: "https://checkout.stripe.com/c/pay/b" } };
    };
    const asked = () => expect.poll(() => state.called("POST", `/orders/${id}/checkout`).length).toBe(1);
    return { state, visits, link, asked };
  }
  const screens = [
    ["danh sách", "/account/orders", "Thanh toán"],
    ["chi tiết", `/account/orders/${id}`, "Tiếp tục thanh toán"],
    ["trang kết quả", `/checkout/result/${id}`, "Thanh toán lại"],
    ["ngay sau khi đặt", "/checkout?variant_id=sku-1&quantity=1", ""],
  ] as const;

  for (const [screen, url, button] of screens)
    for (const leave of [true, false])
      test(`${screen}: ${leave ? "đã về trang chủ thì không mở Stripe" : "còn ở lại thì mở một lần"}`, async ({ page }) => {
        const { visits, link, asked } = await watch(page);
        await page.goto(shop + url);
        if (button) await page.getByRole("button", { name: button, exact: true }).click();
        else {
          await page.getByRole("radio", { name: /Stripe/ }).check();
          await place(page).click();
        }
        await asked();
        if (leave) {
          await page.locator('header a[href="/"]').first().click();
          await expect(page).toHaveURL(`${shop}/`);
        }
        link.open();
        await page.waitForTimeout(800);
        expect(visits).toHaveLength(leave ? 0 : 1);
      });

  test("URL đã đổi khi xác minh lại đơn nhưng màn hình kết quả chưa kịp đóng", async ({ page }) => {
    const { visits, link, asked } = await watch(page);
    await page.goto(shop + "/checkout/result/" + id);
    await page.getByRole("button", { name: "Thanh toán lại", exact: true }).click();
    await asked();
    // BrowserRouter cập nhật history trước khi React gỡ màn hình cũ.
    await page.route("**/api/v1/orders/" + id, async (route) => {
      await page.evaluate(() => history.pushState({}, "", "/"));
      await route.fallback();
    }, { times: 1 });
    const verified = page.waitForResponse("**/api/v1/orders/" + id);
    link.open();
    await (await verified).finished();
    await page.waitForTimeout(800);
    expect(visits).toEqual([]);
    await expect(page).toHaveURL(shop + "/");
  });

  test("đặt từ giỏ và còn ở lại thì vẫn mở Stripe một lần", async ({ page }) => {
    const { state, visits, link, asked } = await watch(page);
    state.carts["khach-a"] = { version: 1, items: [{ variant_id: "sku-1", quantity: 1, selected: true }] };
    await page.goto(`${shop}/checkout`);
    await page.getByRole("radio", { name: /Stripe/ }).check();
    await place(page).click();
    await asked();
    link.open();
    await expect.poll(() => visits.length).toBe(1);
  });
});

test.describe("bản nháp được lưu khi khách đổi thông tin nhận hàng", () => {
  const second = { ...address, id: "address-2", is_default: false, recipient_name: "Người thứ hai", recipient_phone: "0933333333", address_line: "2 Lê Lợi" };

  async function start(page: Page) {
    const state = await mockShop(page);
    state.intercept = (_m, path) => (path === "/me/addresses" ? { json: [address, second] } : undefined);
    await checkout(page, state); // chọn COD: nháp đã có địa chỉ đầu
    return state;
  }
  async function pickSecond(page: Page) {
    await page.getByRole("button", { name: "Đổi", exact: true }).click();
    await page.getByRole("radio", { name: /2 Lê Lợi/ }).check();
    await page.getByRole("button", { name: "Dùng địa chỉ này" }).click();
    await expect(card(page)).toContainText("2 Lê Lợi");
  }

  test("đổi địa chỉ rồi F5 giữ địa chỉ vừa chọn", async ({ page }) => {
    const state = await start(page);
    await pickSecond(page);
    await page.reload();
    await expect(card(page)).toContainText("2 Lê Lợi");
    await expect(name(page)).toHaveValue("Người thứ hai");
    await place(page).click();
    await expect.poll(() => state.called("POST", "/orders").length).toBe(1);
    expect(state.called("POST", "/orders")[0].body!.address_id).toBe("address-2");
  });

  test("gõ tên và số điện thoại rồi F5 ngay vẫn còn", async ({ page }) => {
    await start(page);
    await name(page).fill("Tên gõ tay");
    await page.getByLabel("Số điện thoại", { exact: true }).fill("0944444444");
    await page.reload();
    await expect(name(page)).toHaveValue("Tên gõ tay");
    await expect(page.getByLabel("Số điện thoại", { exact: true })).toHaveValue("0944444444");
    await expect(place(page)).toBeEnabled();
  });
});

test.describe("nút thanh toán sau khi trình duyệt khôi phục trang", () => {
  for (const [screen, url, button] of [
    ["danh sách", "/account/orders", "Thanh toán"],
    ["kết quả", `/checkout/result/${id}`, "Thanh toán lại"],
  ] as const)
    test(`${screen}: bấm Back từ Stripe thì bấm lại được`, async ({ page }) => {
      const state = await mockShop(page);
      state.orders = [
        orderDto({
          status: "PENDING_PAYMENT", payment_method: "stripe", payment_status: "PENDING",
          checkout_eligible: true, cancel_eligible: true,
          history: [{ status: "PENDING_PAYMENT", at: "2026-12-30T00:00:00Z" }],
        }),
      ];
      state.intercept = (_m, path) =>
        path === `/orders/${id}/checkout`
          ? { json: { payment_id: "p1", status: "PENDING", checkout_url: "https://checkout.stripe.com/c/pay/b" } }
          : undefined;
      let left = 0;
      // 204: trình duyệt ở lại trang, giống trang được giữ trong bộ nhớ đệm.
      await page.route("https://checkout.stripe.com/**", (route) => (left++, route.fulfill({ status: 204 })));
      await page.goto(`${shop}${url}`);
      const pay = page.getByRole("button", { name: button, exact: true });
      await pay.click();
      await expect.poll(() => left).toBe(1);
      await expect(pay).toBeDisabled();
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
      await expect(pay).toBeEnabled();
    });
});
