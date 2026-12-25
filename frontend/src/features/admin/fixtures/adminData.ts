import { categories as catalogCategories, products as catalogProducts } from "../../catalog/fixtures/products";
import { sampleOrders } from "../../orders/fixtures/orders";
import type { AdminBrand, AdminCategory, AdminOrder, AdminProduct } from "../model/admin";

const now = new Date().toISOString();
const brandNames = [...new Set(catalogProducts.map((product) => product.brand))];
const brandCountries: Record<string, string> = {
  VeloAxis: "Việt Nam",
  Giant: "Đài Loan",
};

export const initialBrands: AdminBrand[] = brandNames.map((name) => ({
  id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  name,
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  country: brandCountries[name] ?? "Chưa cập nhật",
  description: `${name} – thương hiệu trong danh mục sản phẩm VeloAxis.`,
  logo: "",
  active: true,
}));

export const initialCategories: AdminCategory[] = catalogCategories.map((category, index) => {
  const product = catalogProducts.find((item) => item.category === category.id);
  return {
    id: category.id,
    name: category.name,
    slug: category.id,
    kind: category.kind as "BIKE" | "ACCESSORY",
    parentId: null,
    description: `Danh mục ${category.name.toLowerCase()} của VeloAxis.`,
    image: product?.images[0] ?? "",
    sortOrder: index + 1,
    active: true,
  };
});

export const initialProducts: AdminProduct[] = catalogProducts.map((product) => {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    kind: product.kind,
    categoryId: product.category,
    brandId: product.brand.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    model: product.name,
    year: 2026,
    shortDescription: product.highlight ?? product.description.slice(0, 120),
    description: product.description,
    warranty: product.kind === "BIKE" ? "24 tháng" : "12 tháng",
    specs: { ...product.specs },
    images: product.images.map((src, index) => ({
      id: `${product.id}-image-${index + 1}`,
      src,
      alt: `${product.name} – ảnh ${index + 1}`,
      isPrimary: index === 0,
      variantIds: [],
    })),
    variants: product.variants.map((variant, index) => ({
      id: variant.id,
      sku: variant.id.toUpperCase().replace(/-/g, "-"),
      color: variant.color,
      size: variant.size,
      configuration: [variant.color, variant.size].filter(Boolean).join(" / ") || "Phiên bản mặc định",
      price: variant.price,
      listPrice: variant.listPrice,
      salePrice: variant.price < variant.listPrice ? variant.price : undefined,
      status: "ACTIVE",
      stockOnHand: variant.inStock ? (index === 0 ? 12 : 8) : 0,
      reserved: variant.inStock ? (index === 0 ? 2 : 1) : 0,
      imageId: `${product.id}-image-1`,
    })),
    status: "ACTIVE",
    updatedAt: now,
  };
});

const stripeOrders: AdminOrder[] = sampleOrders.map((order, index) => {
  const paymentAttempts = order.payment_status === "SUCCEEDED"
    ? [
        ...(index === 5 ? [{ id: `${order.id}-pay-1`, createdAt: new Date(Date.parse(order.created_at) + 2 * 60_000).toISOString(), amount: order.total, status: "FAILED" as const, reference: `PAY-${index + 1}-01` }] : []),
        { id: `${order.id}-pay-final`, createdAt: order.paid_at ?? order.created_at, amount: order.total, status: "SUCCEEDED" as const, reference: `PAY-${index + 1}-02` },
      ]
    : [{
        id: `${order.id}-pay-1`,
        createdAt: order.created_at,
        amount: order.total,
        status: order.payment_status,
        reference: `PAY-${index + 1}-01`,
      }];
  const sampleEmailStatuses: AdminOrder["emails"][number]["status"][] = ["QUEUED", "QUEUED", "QUEUED", "QUEUED", "QUEUED", "QUEUED", "FAILED", "ACCEPTED", "SENDING", "UNKNOWN"];
  const emailStatuses = index === 6 ? ["FAILED", "QUEUED"] as const : [sampleEmailStatuses[index]];
  return {
    ...order,
    payment_method: "stripe",
    history: order.history.map((entry) => ({ ...entry, actor: "Hệ thống" })),
    payments: paymentAttempts,
    emails: emailStatuses.map((status, attemptIndex) => ({
      id: `${order.id}-email-${attemptIndex + 1}`,
      recipient: order.email,
      createdAt: new Date(Date.parse(order.created_at) + attemptIndex * 5 * 60_000).toISOString(),
      status,
      provider: "Mailtrap Sandbox",
    })),
    reconciliationRequested: order.payment_status === "REVIEW_REQUIRED",
  };
});

// COD samples are Admin-only; the customer checkout fixture/repository is unchanged.
// New checkout already creates COD orders in CONFIRMED, with payment PENDING.
export const sampleCodOrders: AdminOrder[] = (["CONFIRMED", "PREPARING", "SHIPPING"] as const).map((status, index) => {
  const base = sampleOrders[4 + index];
  const id = `admin-cod-${index + 1}`;
  const createdAt = new Date(Date.now() - (index + 1) * 3_600_000).toISOString();
  const history = (["CONFIRMED", "PREPARING", "SHIPPING"] as const).slice(0, index + 1).map((step, stepIndex) => ({
    status: step, at: new Date(Date.parse(createdAt) + stepIndex * 600_000).toISOString(),
    actor: stepIndex === 0 ? "Hệ thống" : "Quản trị viên",
  }));
  return {
    ...base, id, number: `VA-COD0${index + 1}`, created_at: createdAt, status,
    payment_method: "cod", payment_status: "PENDING", payment_deadline: "", paid_at: undefined,
    recipient: { full_name: "Trần Minh (mẫu)", phone: "0900000000" }, email: "cod@example.com",
    history, checkout_eligible: false, cancel_eligible: status === "CONFIRMED",
    payments: [], emails: [], reconciliationRequested: false,
  };
});

export const initialOrders: AdminOrder[] = [...stripeOrders, ...sampleCodOrders];

export const emptyProduct = (): AdminProduct => ({
  id: crypto.randomUUID(),
  slug: "",
  name: "",
  kind: "BIKE",
  categoryId: "",
  brandId: null,
  model: "",
  year: 2026,
  shortDescription: "",
  description: "",
  warranty: "24 tháng",
  specs: {},
  images: [],
  variants: [],
  status: "DRAFT",
  updatedAt: now,
});
