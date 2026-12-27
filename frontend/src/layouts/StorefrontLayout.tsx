import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import { CartButton, CartDrawer } from "../features/cart/CartDrawer";
import { useQuery } from "@tanstack/react-query";
import { BagIcon, ChevronIcon, SearchIcon, UserIcon } from "../shared/ui/icons";
import { useAuth } from "../features/auth/AuthContext";
import {
  catalogRepository,
  isLocalCatalog,
} from "../features/catalog/api/repository";

const shopLinks = [
  { id: "home", label: "Trang chủ", to: "/" },
  { id: "BIKE", label: "Xe đạp", to: "/products?kind=BIKE" },
  { id: "ACCESSORY", label: "Phụ kiện", to: "/products?kind=ACCESSORY" },
  { id: "sale", label: "Khuyến mãi", to: "/promotions" },
];

function StoreLogo() {
  return (
    <Link to="/" className="store-logo" aria-label="VeloAxis — Trang chủ">
      <img src="/media/brand/veloaxis.svg" alt="" width="76" height="76" />
    </Link>
  );
}

export function StorefrontLayout() {
  const facets = useQuery({
    queryKey: ["catalog-facets"],
    queryFn: ({ signal }) => catalogRepository.facets(signal),
  });
  const categories = facets.data?.categories ?? [];
  const { user } = useAuth();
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
  const [searching, setSearching] = useState(false);
  useEffect(() => setSearching(false), [location.pathname, location.search]);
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
      : ["/promotions", "/khuyen-mai"].includes(location.pathname) ||
          catalogParams?.get("sale_only") === "true" ||
          catalogParams?.get("has_voucher") === "true" ||
          catalogParams?.has("release_id")
        ? "sale"
        : catalogParams?.get("kind");
  const displayName = user && (user.full_name || user.username);
  const onAccount =
    location.pathname.startsWith("/account/") ||
    [
      "/account",
      "/login",
      "/register",
      "/forgot-password",
      "/reset-password",
    ].includes(location.pathname);

  return (
    <>
      <a className="skip-link" href="#main-content">
        Đến nội dung
      </a>
      <header className="site-header">
        <div className="shop-header">
          <StoreLogo />
          <nav className="shop-nav" aria-label="Điều hướng chính">
            {shopLinks.map(({ id, label, to }) => {
              const link = (
                <Link
                  key={id}
                  to={to}
                  aria-current={
                    id === activeShopLink
                      ? isCatalog || id === "home" || id === "sale"
                        ? "page"
                        : "location"
                      : undefined
                  }
                >
                  {label}
                </Link>
              );
              if (id !== "BIKE") return link;
              return (
                <div className="nav-menu" key={id}>
                  {link}
                  <span className="nav-chevron">
                    <ChevronIcon />
                  </span>
                  <div className="nav-dropdown">
                    {categories
                      .filter((c) => c.kind === "BIKE")
                      .map((c) => (
                        <Link
                          key={c.id}
                          to={`/products?kind=BIKE&category_id=${c.id}`}
                        >
                          {c.name}
                        </Link>
                      ))}
                  </div>
                </div>
              );
            })}
          </nav>
          <div className="header-actions">
            <button
              type="button"
              className="header-icon"
              aria-label="Mở tìm kiếm"
              aria-expanded={searching}
              onClick={() => setSearching(!searching)}
            >
              <SearchIcon />
            </button>
            <Link
              className="header-icon header-account"
              to="/account"
              aria-label={displayName || "Tài khoản"}
              aria-current={
                onAccount
                  ? location.pathname === "/account"
                    ? "page"
                    : "location"
                  : undefined
              }
            >
              {user ? (
                <span className="avatar-initial" aria-hidden="true">
                  {displayName?.trim().split(/\s+/).at(-1)?.[0]?.toUpperCase()}
                </span>
              ) : (
                <UserIcon />
              )}
            </Link>
            <CartButton icon={<BagIcon />} />
          </div>
        </div>
        {searching && (
          <form className="header-search-panel" role="search" onSubmit={search}>
            <input
              autoFocus
              name="q"
              type="search"
              aria-label="Tìm kiếm sản phẩm"
              placeholder="Tìm kiếm sản phẩm"
              defaultValue={params.get("q") ?? ""}
            />
            <button type="submit" aria-label="Tìm kiếm">
              <SearchIcon />
            </button>
          </form>
        )}
      </header>
      <main id="main-content" ref={main} tabIndex={-1}>
        <Outlet />
      </main>
      <CartDrawer />
      <footer className="site-footer">
        <div className="shop-footer">
          <StoreLogo />
          <nav aria-labelledby="footer-shop">
            <h2 id="footer-shop">Cửa hàng</h2>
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
            <Link to="/account">Hồ sơ</Link>
            <Link to="/account/orders">Đơn hàng của tôi</Link>
          </nav>
          <p className="footer-note">
            VeloAxis
            {isLocalCatalog && " · Bản thử nghiệm nội bộ với dữ liệu mẫu"}
          </p>
        </div>
      </footer>
    </>
  );
}
