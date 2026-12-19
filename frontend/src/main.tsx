import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { api } from "./shared/api/client";

function App() {
  const [status, setStatus] = useState("Đang kiểm tra kết nối…");

  useEffect(() => {
    const controller = new AbortController();
    async function checkBackend() {
      try {
        const { data } = await api.GET("/api/v1/health/ready", {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setStatus(data?.status === "ok" ? "Đã kết nối cơ sở dữ liệu" : "Cơ sở dữ liệu chưa sẵn sàng");
        }
      } catch {
        if (!controller.signal.aborted) setStatus("Không kết nối được API");
      }
    }

    void checkBackend();
    return () => controller.abort();
  }, []);

  return (
    <main>
      <h1>VeloAxis</h1>
      <p role="status">{status}</p>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode><App /></StrictMode>,
);
