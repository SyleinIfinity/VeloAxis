import { useCategories } from "../features/catalog/api/repository";
import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import { useAuth } from "../features/auth/AuthContext";
import { useCartOpen } from "../features/cart/cart";
import { CartButton, CartDrawer } from "../features/cart/CartDrawer";
import { ChatWidget } from "../features/chatbot/ChatWidget";
import { NotificationButton } from "../features/notifications/NotificationButton";

import { BagIcon, ChevronIcon, SearchIcon, UserIcon } from "../shared/ui/icons";

const shopLinks = [
  { id: "home", label: "Trang chủ", to: "/" },
  { id: "BIKE", label: "Xe đạp", to: "/products?kind=BIKE" },
  { id: "ACCESSORY", label: "Phụ kiện", to: "/products?kind=ACCESSORY" },
  { id: "promotions", label: "Khuyến mãi", to: "/promotions" },
];

function StoreLogo() {
  return (
    <Link to="/" className="store-logo" aria-label="VeloAxis — Trang chủ">
      <img src="/media/brand/veloaxis.svg" alt="" width="76" height="76" />
    </Link>
  );
}

export function StorefrontLayout() {
  const { user, isError, refreshUser, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const main = useRef<HTMLElement>(null);
  const catsQuery = useCategories();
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

  const [layer, show] = useState<
    "account" | "bikes" | "search" | "inbox" | null
  >(null);
  const cart = useCartOpen();
  const searching = layer === "search";
  const header = useRef<HTMLElement>(null);
  const hovered = useRef(false);
  useEffect(() => {
    show(null);
    hovered.current = false;
  }, [location.key, user?.id, cart]);
  useEffect(() => {
    if (!layer || layer === "inbox") return;
    function outside(e: Event) {
      if (
        e.target instanceof Element &&
        !e.target.closest('[data-layer="' + layer + '"]')
      )
        show(null);
    }
    function escape(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      e.preventDefault();
      show(null);
      header.current
        ?.querySelector<HTMLButtonElement>('[data-trigger="' + layer + '"]')
        ?.focus();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [layer]);
  const params = new URLSearchParams(location.search);
  const activeShopLink =
    location.pathname === "/"
      ? "home"
      : ["/promotions", "/khuyen-mai"].includes(location.pathname) ||
          params.get("has_voucher") === "true" ||
          params.has("release_id")
        ? "promotions"
        : params.get("kind");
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
      <header className="site-header" ref={header}>
        <div className="shop-header">
          <StoreLogo />
          <nav className="shop-nav" aria-label="Điều hướng chính">
            {shopLinks.map(({ id, label, to }) => {
              const link = (
                <Link
                  key={id}
                  to={to}
                  aria-current={id === activeShopLink ? "page" : undefined}
                >
                  {label}
                </Link>
              );
              if (id !== "BIKE") return link;
              return (
                <div className="nav-menu" key={id} data-layer="bikes">
                  {link}
                  <button
                    className="nav-chevron"
                    data-trigger="bikes"
                    aria-label="Danh mục xe đạp"
                    aria-expanded={layer === "bikes"}
                    onClick={() => show(layer === "bikes" ? null : "bikes")}
                  >
                    <ChevronIcon />
                  </button>
                  {layer === "bikes" && (
                    <div className="nav-dropdown">
                      {catsQuery.isError && (
                        <button onClick={() => void catsQuery.refetch()}>
                          Thử lại danh mục
                        </button>
                      )}
                      {(catsQuery.data ?? [])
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
                  )}
                </div>
              );
            })}
          </nav>
          <div className="header-actions">
            <button
              type="button"
              className="header-icon"
              data-layer="search"
              data-trigger="search"
              aria-label={searching ? "Đóng tìm kiếm" : "Mở tìm kiếm"}
              aria-expanded={searching}
              onClick={() => show(searching ? null : "search")}
            >
              <SearchIcon />
            </button>
            <NotificationButton
              open={layer === "inbox"}
              onOpenChange={(open) =>
                show((old) => (open ? "inbox" : old === "inbox" ? null : old))
              }
            />
            {user ? (
              <div
                className="quick-account"
                data-layer="account"
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse" && layer !== "inbox") {
                    hovered.current = true;
                    show("account");
                  }
                }}
                onPointerLeave={(e) => {
                  if (
                    e.pointerType === "mouse" &&
                    !e.currentTarget.contains(document.activeElement)
                  )
                    show((old) => (old === "account" ? null : old));
                }}
              >
                <button
                  className="header-icon header-account"
                  data-trigger="account"
                  aria-label={displayName || "Tài khoản"}
                  aria-expanded={layer === "account"}
                  aria-current={onAccount ? "page" : undefined}
                  onClick={() => {
                    show(
                      layer === "account" && !hovered.current
                        ? null
                        : "account",
                    );
                    hovered.current = false;
                  }}
                >
                  {user.avatar_url ? (
                    <img
                      className="avatar-initial"
                      alt=""
                      src={user.avatar_url}
                    />
                  ) : (
                    <span className="avatar-initial" aria-hidden="true">
                      {displayName
                        ?.trim()
                        .split(/\s+/)
                        .at(-1)?.[0]
                        ?.toUpperCase()}
                    </span>
                  )}
                </button>
                {layer === "account" && (
                  <nav className="quick-links" aria-label="Tài khoản nhanh">
                    <Link to="/account">Hồ sơ</Link>
                    <Link to="/account/address">Sổ địa chỉ</Link>
                    <Link to="/account/orders">Đơn hàng</Link>
                    <button
                      onClick={() =>
                        void logout().then(() =>
                          navigate("/login", { replace: true }),
                        )
                      }
                    >
                      Đăng xuất
                    </button>
                  </nav>
                )}
              </div>
            ) : (
              <Link
                className="header-icon header-account"
                to="/account"
                aria-label="Tài khoản"
              >
                <UserIcon />
              </Link>
            )}
            <CartButton icon={<BagIcon />} />
          </div>
        </div>
        {searching && (
          <form
            data-layer="search"
            className="header-search-panel"
            role="search"
            onSubmit={search}
          >
            <input
              autoFocus
              name="q"
              type="search"
              aria-label="Tìm kiếm sản phẩm"
              placeholder="Tìm kiếm sản phẩm, mã SP-, SKU..."
              defaultValue={params.get("q") ?? ""}
            />
            <button type="submit" aria-label="Tìm kiếm">
              <SearchIcon />
            </button>
          </form>
        )}
      </header>
      <main id="main-content" ref={main} tabIndex={-1}>
        {isError && (
          <div className="container form-alert" role="alert">
            Chưa xác minh được phiên.{" "}
            <button
              className="button subtle"
              onClick={() => void refreshUser()}
            >
              Thử lại
            </button>
          </div>
        )}
        {!(
          isError && /^\/(account|checkout)(\/|$)/.test(location.pathname)
        ) && <Outlet />}
      </main>
      <CartDrawer />
      <ChatWidget />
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
            {(!user || user.role === "CUSTOMER") && (
              <Link to="/account/vouchers">Voucher của tôi</Link>
            )}
            <Link to="/account/orders">Đơn hàng của tôi</Link>
          </nav>
          <p className="footer-note">
            VeloAxis · Xe đạp &amp; Phụ kiện thể thao
          </p>
        </div>
      </footer>
    </>
  );
}
