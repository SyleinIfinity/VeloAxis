import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { initialBrands, initialCategories, initialOrders, initialProducts } from "../fixtures/adminData";
import type { OrderStatus } from "../../orders/model";
import type {
  AdminBrand,
  AdminCategory,
  AdminOrder,
  AdminProduct,
  AdminSku,
  EmailLog,
  PaymentAttempt,
  ProductStatus,
} from "../model/admin";

const storageKey = "veloaxis.admin.preview.v1";
interface AdminSnapshot {
  products: AdminProduct[];
  categories: AdminCategory[];
  brands: AdminBrand[];
  orders: AdminOrder[];
}
const initialSnapshot: AdminSnapshot = {
  products: initialProducts,
  categories: initialCategories,
  brands: initialBrands,
  orders: initialOrders,
};

function readSnapshot(): AdminSnapshot {
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey) ?? "null") as Partial<AdminSnapshot> | null;
    if (
      stored && Array.isArray(stored.products) && Array.isArray(stored.categories) &&
      Array.isArray(stored.brands) && Array.isArray(stored.orders)
    ) return stored as AdminSnapshot;
  } catch {
    // Dữ liệu demo hỏng hoặc storage bị chặn: dùng fixture ban đầu.
  }
  return initialSnapshot;
}

interface AdminStoreValue extends AdminSnapshot {
  saveProduct: (product: AdminProduct) => void;
  updateProductStatus: (id: string, status: ProductStatus) => void;
  updateSkuPrice: (productId: string, skuId: string, price: number, salePrice?: number, saleStart?: string, saleEnd?: string) => void;
  adjustStock: (productId: string, skuId: string, direction: "INCREASE" | "DECREASE", quantity: number, reason: string) => void;
  saveCategory: (category: AdminCategory) => void;
  toggleCategory: (id: string) => void;
  saveBrand: (brand: AdminBrand) => void;
  toggleBrand: (id: string) => void;
  advanceOrder: (id: string, status: OrderStatus) => void;
  cancelOrder: (id: string, reason: string) => void;
  requestReconciliation: (id: string) => void;
  appendEmail: (orderId: string, email: EmailLog) => void;
  addPaymentAttempt: (orderId: string, payment: PaymentAttempt) => void;
  resetDemo: () => void;
}
const AdminStoreContext = createContext<AdminStoreValue | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<AdminSnapshot>(readSnapshot);

  useEffect(() => {
    try { sessionStorage.setItem(storageKey, JSON.stringify(snapshot)); }
    catch { /* Bản demo vẫn hoạt động trong bộ nhớ nếu storage đầy/bị chặn. */ }
  }, [snapshot]);

  const saveProduct = useCallback((product: AdminProduct) => {
    setSnapshot((current) => {
      const exists = current.products.some((item) => item.id === product.id);
      const next = { ...product, updatedAt: new Date().toISOString() };
      return { ...current, products: exists ? current.products.map((item) => item.id === product.id ? next : item) : [next, ...current.products] };
    });
  }, []);

  const updateProductStatus = useCallback((id: string, status: ProductStatus) => {
    setSnapshot((current) => ({ ...current, products: current.products.map((item) => item.id === id ? { ...item, status, updatedAt: new Date().toISOString() } : item) }));
  }, []);

  const updateSkuPrice = useCallback((productId: string, skuId: string, price: number, salePrice?: number, saleStart?: string, saleEnd?: string) => {
    setSnapshot((current) => ({
      ...current,
      products: current.products.map((product) => product.id !== productId ? product : {
        ...product,
        updatedAt: new Date().toISOString(),
        variants: product.variants.map((sku) => sku.id !== skuId ? sku : {
          ...sku, listPrice: price, price: salePrice ?? price, salePrice, saleStart, saleEnd,
        }),
      }),
    }));
  }, []);

  const adjustStock = useCallback((productId: string, skuId: string, direction: "INCREASE" | "DECREASE", quantity: number, reason: string) => {
    setSnapshot((current) => ({
      ...current,
      products: current.products.map((product) => product.id !== productId ? product : {
        ...product,
        updatedAt: new Date().toISOString(),
        variants: product.variants.map((sku) => sku.id !== skuId ? sku : {
          ...sku,
          stockOnHand: sku.stockOnHand + (direction === "INCREASE" ? quantity : -quantity),
          stockMovements: [...(sku.stockMovements ?? []), {
            id: crypto.randomUUID(), createdAt: new Date().toISOString(), direction, quantity, reason,
            stockAfter: sku.stockOnHand + (direction === "INCREASE" ? quantity : -quantity),
          }],
        }),
      }),
    }));
  }, []);

  const saveCategory = useCallback((category: AdminCategory) => {
    setSnapshot((current) => {
      const exists = current.categories.some((item) => item.id === category.id);
      return { ...current, categories: exists ? current.categories.map((item) => item.id === category.id ? category : item) : [...current.categories, category] };
    });
  }, []);
  const toggleCategory = useCallback((id: string) => {
    setSnapshot((current) => ({ ...current, categories: current.categories.map((item) => item.id === id ? { ...item, active: !item.active } : item) }));
  }, []);
  const saveBrand = useCallback((brand: AdminBrand) => {
    setSnapshot((current) => {
      const exists = current.brands.some((item) => item.id === brand.id);
      return { ...current, brands: exists ? current.brands.map((item) => item.id === brand.id ? brand : item) : [...current.brands, brand] };
    });
  }, []);
  const toggleBrand = useCallback((id: string) => {
    setSnapshot((current) => ({ ...current, brands: current.brands.map((item) => item.id === id ? { ...item, active: !item.active } : item) }));
  }, []);

  const advanceOrder = useCallback((id: string, status: OrderStatus) => {
    const now = new Date().toISOString();
    setSnapshot((current) => ({
      ...current,
      orders: current.orders.map((order) => order.id !== id ? order : {
        ...order,
        status,
        history: [...order.history, { status, at: now, actor: "Quản trị viên" }],
      }),
    }));
  }, []);
  const cancelOrder = useCallback((id: string, reason: string) => {
    const now = new Date().toISOString();
    setSnapshot((current) => ({
      ...current,
      orders: current.orders.map((order) => order.id !== id ? order : {
        ...order,
        cancelReason: reason,
        cancel_eligible: false,
        checkout_eligible: false,
        cancel_pending: order.payment_status === "PROCESSING" || order.payment_status === "REVIEW_REQUIRED",
        status: order.payment_status === "PROCESSING" || order.payment_status === "REVIEW_REQUIRED" ? order.status : "CANCELLED",
        payment_status: order.payment_status === "PROCESSING" || order.payment_status === "REVIEW_REQUIRED" ? "REVIEW_REQUIRED" : order.payment_status === "PENDING" ? "CANCELLED" : order.payment_status,
        reconciliationRequested: order.payment_status === "PROCESSING" || order.payment_status === "REVIEW_REQUIRED",
        history: order.payment_status === "PROCESSING" || order.payment_status === "REVIEW_REQUIRED" ? order.history : [...order.history, { status: "CANCELLED", at: now, actor: "Quản trị viên", reason }],
      }),
    }));
  }, []);
  const requestReconciliation = useCallback((id: string) => {
    setSnapshot((current) => ({
      ...current,
      orders: current.orders.map((order) => order.id !== id ? order : {
        ...order,
        reconciliationRequested: true,
        payment_status: "REVIEW_REQUIRED",
        payments: order.payments.map((payment) => payment.status === "PROCESSING" ? { ...payment, status: "REVIEW_REQUIRED" } : payment),
      }),
    }));
  }, []);
  const appendEmail = useCallback((orderId: string, email: EmailLog) => {
    setSnapshot((current) => ({ ...current, orders: current.orders.map((order) => order.id === orderId ? { ...order, emails: [...order.emails, email] } : order) }));
  }, []);
  const addPaymentAttempt = useCallback((orderId: string, payment: PaymentAttempt) => {
    setSnapshot((current) => ({ ...current, orders: current.orders.map((order) => order.id === orderId ? { ...order, payments: [...order.payments, payment] } : order) }));
  }, []);
  const resetDemo = useCallback(() => setSnapshot(initialSnapshot), []);

  const value = useMemo<AdminStoreValue>(() => ({
    ...snapshot, saveProduct, updateProductStatus, updateSkuPrice, adjustStock,
    saveCategory, toggleCategory, saveBrand, toggleBrand, advanceOrder, cancelOrder,
    requestReconciliation, appendEmail, addPaymentAttempt, resetDemo,
  }), [snapshot, saveProduct, updateProductStatus, updateSkuPrice, adjustStock, saveCategory, toggleCategory, saveBrand, toggleBrand, advanceOrder, cancelOrder, requestReconciliation, appendEmail, addPaymentAttempt, resetDemo]);

  return <AdminStoreContext.Provider value={value}>{children}</AdminStoreContext.Provider>;
}

export function useAdminStore() {
  const store = useContext(AdminStoreContext);
  if (!store) throw new Error("AdminProvider is missing");
  return store;
}

export function availableStock(sku: AdminSku) {
  return Math.max(0, sku.stockOnHand - sku.reserved);
}

export function effectiveSkuPrice(sku: AdminSku, at = Date.now()) {
  if (!sku.salePrice) return sku.listPrice;
  if (!sku.saleStart && !sku.saleEnd) return sku.salePrice;
  const start = sku.saleStart ? Date.parse(sku.saleStart) : Number.NEGATIVE_INFINITY;
  const end = sku.saleEnd ? Date.parse(sku.saleEnd) : Number.POSITIVE_INFINITY;
  return at >= start && at <= end ? sku.salePrice : sku.listPrice;
}

export function getPaidRevenue(orders: AdminOrder[]) {
  return orders.reduce((sum, order) => {
    const allocated = order.payment_status === "SUCCEEDED" &&
      Boolean(order.paid_at) && order.status !== "CANCELLED" && order.status !== "EXPIRED";
    return sum + (allocated ? order.total : 0);
  }, 0);
}

export function nextOrderStatus(status: OrderStatus): OrderStatus | null {
  const next: Partial<Record<OrderStatus, OrderStatus>> = {
    CONFIRMED: "PREPARING", PREPARING: "SHIPPING", SHIPPING: "COMPLETED",
  };
  return next[status] ?? null;
}
