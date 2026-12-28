import { expect, test as base, type Page } from "@playwright/test";
import type { components } from "../../../frontend/packages/api-client/generated/schema";

type UserMe = components["schemas"]["UserMe"];
type Provider = "google" | "facebook";
type Address = components["schemas"]["AddressDTO"];
const provinces = [
  {
    code: "48",
    name: "Đà Nẵng",
    wards: [
      { code: "20194", name: "Hải Châu" },
      { code: "20200", name: "Hòa Cường" },
    ],
  },
];
function address(id: string, line: string, ward: string, isDefault: boolean): Address {
  return {
    id,
    address_line: line,
    province_code: "48",
    province_name: "Đà Nẵng",
    ward_code: ward,
    ward_name: provinces[0].wards.find((w) => w.code === ward)!.name,
    is_default: isDefault,
    created_at: "2026-01-01T00:00:00Z",
  };
}

interface CheckoutAuth {
  clearAddresses(): void;
  verifyEmail(email: string): void;
  existingGoogleAccount(): void;
  oauthRequests: {
    provider: Provider;
    intent: string;
    returnTo: string | null;
  }[];
}

// Mock only the current auth API/provider boundary. Checkout still executes its
// real local repository, idempotency, quote and payment-result implementation.
async function mockCheckoutAuth(page: Page): Promise<CheckoutAuth> {
  const customer: UserMe = {
    id: "11000000-0000-0000-0000-000000000001",
    username: "demo",
    full_name: "Nguyễn An",
    email: "an@example.com",
    email_verified: true,
    has_password: true,
    linked_providers: [],
    phone: "",
    role: "CUSTOMER",
    status: "ACTIVE",
    avatar_url: null,
    default_address: null,
  };
  let current: UserMe | null = null;
  let googleExists = false;
  let addresses = [
    address("a1000000-0000-0000-0000-000000000001", "1 Bạch Đằng", "20194", true),
  ];
  const oauthRequests: CheckoutAuth["oauthRequests"] = [];
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (path === "/api/v1/auth/providers")
      return route.fulfill({ json: { google: true, facebook: true } });
    if (path === "/api/v1/auth/login") {
      const body = request.postDataJSON();
      if (body.username !== "demo" || body.password !== "VeloAxis123!")
        return route.fulfill({
          status: 401,
          json: { message: "Thông tin đăng nhập không đúng." },
        });
      current = { ...customer };
      return route.fulfill({ json: current });
    }
    if (path === "/api/v1/auth/logout") {
      current = null;
      return route.fulfill({ status: 204 });
    }
    if (path === "/api/v1/auth/register") {
      const body = request.postDataJSON();
      current = {
        ...customer,
        username: body.username,
        full_name: null,
        email: body.email,
        email_verified: true,
      };
      return route.fulfill({ status: 201, json: current });
    }
    if (path === "/api/v1/me") {
      if (!current)
        return route.fulfill({
          status: 401,
          json: { message: "Vui lòng đăng nhập." },
        });
      if (request.method() === "PATCH") {
        const body = request.postDataJSON();
        const email = body.email?.trim().toLowerCase() || null;
        current = {
          ...current,
          full_name: body.full_name ?? current.full_name,
          phone: body.phone ?? current.phone,
          email,
          email_verified: email === current.email && current.email_verified,
        };
      }
      return route.fulfill({ json: current });
    }
    const provider =
      path === "/api/v1/auth/google"
        ? "google"
        : path === "/api/v1/auth/facebook"
          ? "facebook"
          : undefined;
    if (provider) {
      const intent = url.searchParams.get("intent") ?? "login";
      const returnTo = url.searchParams.get("return_to");
      oauthRequests.push({ provider, intent, returnTo });
      const params = new URLSearchParams(
        returnTo ? { return_to: returnTo } : {},
      );
      if (provider === "google" && intent === "register" && googleExists) {
        params.set("oauth_error", "identity_exists");
        params.set("provider", provider);
        return route.fulfill({
          status: 302,
          headers: { Location: `/register?${params}` },
        });
      }
      current = {
        ...customer,
        id:
          provider === "google"
            ? "11000000-0000-0000-0000-000000000002"
            : "11000000-0000-0000-0000-000000000003",
        username: provider,
        full_name: provider === "google" ? "Mai Linh" : "Vũ Khôi",
        email: provider === "google" ? "linh@example.com" : null,
        email_verified: provider === "google",
        has_password: false,
        linked_providers: [provider],
      };
      if (intent === "register") {
        params.set("registered_provider", provider);
        return route.fulfill({
          status: 302,
          headers: { Location: `/account?${params}` },
        });
      }
      return route.fulfill({
        status: 302,
        headers: { Location: returnTo ?? "/account" },
      });
    }
    if (path === "/api/v1/locations")
      return route.fulfill({ json: provinces });
    if (path === "/api/v1/me/addresses") {
      if (request.method() !== "POST") return route.fulfill({ json: addresses });
      const body = request.postDataJSON();
      const added = address(
        `a1000000-0000-0000-0000-00000000000${addresses.length + 2}`,
        body.address_line,
        body.ward_code,
        addresses.length === 0,
      );
      addresses = [...addresses, added];
      return route.fulfill({ status: 201, json: added });
    }
    if (path === "/api/v1/me/favorites") return route.fulfill({ json: [] });
    return route.fallback();
  });
  return {
    oauthRequests,
    clearAddresses() {
      addresses = [];
    },
    verifyEmail(email) {
      if (!current) throw new Error("No authenticated customer");
      current = { ...current, email, email_verified: true };
    },
    existingGoogleAccount() {
      googleExists = true;
    },
  };
}

export const test = base.extend<{ checkoutAuth: CheckoutAuth }>({
  checkoutAuth: [
    async ({ page }, use) => {
      await use(await mockCheckoutAuth(page));
    },
    { auto: true },
  ],
});
export { expect };
