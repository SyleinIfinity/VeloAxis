import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Link, Route, Routes } from "react-router";
import { useEffect, useState } from "react";
import { StorefrontLayout } from "../layouts/StorefrontLayout";
import { CatalogPage } from "../pages/storefront/CatalogPage";
import { ProductDetailPage } from "../pages/storefront/ProductDetailPage";
import { NotFound } from "../shared/ui/States";
import { api } from "../shared/api/client";
const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
});
function Landing() {
  const [status, setStatus] = useState("Đang kiểm tra kết nối…");
  useEffect(() => {
    const controller = new AbortController();
    void api
      .GET("/api/v1/health/ready", { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted)
          setStatus(
            data?.status === "ok"
              ? "Đã kết nối cơ sở dữ liệu"
              : "Cơ sở dữ liệu chưa sẵn sàng",
          );
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("Không kết nối được API");
      });
    return () => controller.abort();
  }, []);
  return (
    <div className="state-panel">
      <p className="eyebrow">RIDE YOUR OWN WAY</p>
      <h1>VeloAxis</h1>
      <p role="status">{status}</p>
      <Link className="button primary" to="/products">
        Khám phá sản phẩm ↗
      </Link>
    </div>
  );
}
export function App() {
  return (
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <Routes>
          <Route element={<StorefrontLayout />}>
            <Route index element={<Landing />} />
            <Route path="products" element={<CatalogPage />} />
            <Route path="products/:slug" element={<ProductDetailPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
