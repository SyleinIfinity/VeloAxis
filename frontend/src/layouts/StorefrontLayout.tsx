import { FormEvent, useEffect, useRef } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import { isLocalAccount } from "../features/auth/LocalAccount";
import { isLocalCatalog } from "../features/catalog/api/repository";

const shopLinks = [
  { id: "home", label: "Trang chủ", to: "/" },
  { id: "BIKE", label: "Xe đạp", to: "/products?kind=BIKE" },
  { id: "ACCESSORY", label: "Phụ kiện", to: "/products?kind=ACCESSORY" },
  { id: "sale", label: "Khuyến mãi", to: "/products?sale_only=true" },
];

export function StorefrontLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [location.pathname]);
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    navigate({
      pathname: "/products",
      search: q ? new URLSearchParams({ q }).toString() : "",
    });
  }
  const params = new URLSearchParams(location.search);
  const isCatalog = location.pathname === "/products";
  const from = location.state?.from;
  const catalogParams = isCatalog
    ? params
    : location.pathname.startsWith("/products/") &&
        typeof from === "string" &&
        from.startsWith("/products?")
      ? new URLSearchParams(from.slice("/products?".length))
      : undefined;
  const activeShopLink =
    location.pathname === "/"
      ? "home"
      : catalogParams?.get("sale_only") === "true"
        ? "sale"
        : catalogParams?.get("kind");
  const onAccount = location.pathname.startsWith("/account/") ||
    ["/account", "/login", "/register"].includes(location.pathname);

  return (
    <>
      <a className="skip-link" href="#main-content">
        Đến nội dung
      </a>
      {(isLocalCatalog || isLocalAccount) && (
        <div className="demo-strip">Bản xem trước dùng dữ liệu mẫu</div>
      )}
      <header className="site-header">
        <div className="header-inner">
          <Link to="/" className="wordmark" aria-label="VeloAxis — Trang chủ">
            VELOAXIS<span>/</span>
          </Link>
          <nav aria-label="Điều hướng chính">
            {shopLinks.map(({ id, label, to }) => (
              <Link
                key={id}
                to={to}
                aria-current={
                  id === activeShopLink
                    ? isCatalog || id === "home"
                      ? "page"
                      : "location"
                    : undefined
                }
              >
                {label}
              </Link>
            ))}
          </nav>
          <form className="header-search" role="search" onSubmit={search}>
            <input
              key={params.get("q") ?? ""}
              name="q"
              type="search"
              aria-label="Tìm kiếm sản phẩm"
              placeholder="Tìm kiếm"
              defaultValue={params.get("q") ?? ""}
            />
            <button type="submit" aria-label="Tìm kiếm">
              <span className="search-icon" aria-hidden="true" />
            </button>
          </form>
          <Link
            className="header-account"
            to="/account"
            aria-current={
              onAccount
                ? location.pathname === "/account"
                  ? "page"
                  : "location"
                : undefined
            }
          >
            <span className="account-icon" aria-hidden="true" />
            Tài khoản
          </Link>
        </div>
      </header>
      <main id="main-content" ref={main} tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container footer-inner">
          <div>
            <Link className="wordmark" to="/" aria-label="VeloAxis — Trang chủ">
              VELOAXIS<span>/</span>
            </Link>
          </div>
          <nav aria-labelledby="footer-shop">
            <h2 id="footer-shop">Mua sắm</h2>
            {shopLinks
              .filter((item) => item.id !== "home")
              .map(({ id, to, label }) => (
                <Link key={id} to={to}>
                  {label}
                </Link>
              ))}
          </nav>
          <nav aria-labelledby="footer-account">
            <h2 id="footer-account">Tài khoản</h2>
            <Link to="/account">Thông tin cá nhân</Link>
            <Link to="/account/orders">Đơn hàng của tôi</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
