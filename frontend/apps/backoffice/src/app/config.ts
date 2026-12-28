export const storefrontUrl = (
  import.meta.env.VITE_STOREFRONT_URL ||
  (import.meta.env.DEV ? "http://127.0.0.1:5173" : "https://veloaxis.liems.io.vn")
).replace(/\/+$/, "");
