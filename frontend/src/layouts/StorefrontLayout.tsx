import { FormEvent, useEffect, useRef } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import { isLocalCatalog } from "../features/catalog/api/repository";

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
    navigate(`/products?${new URLSearchParams(q ? { q } : {})}`);
  }
  const params = new URLSearchParams(location.search);
  return (
    <>
      <a className="skip-link" href="#main-content">
        Đến nội dung
      </a>
      {isLocalCatalog && (
        <div className="demo-strip">
          Bản xem trước · Dữ liệu mẫu local · Chưa kết nối mua hàng
        </div>
      )}
      <header className="site-header">
        <div className="header-inner">
          <Link to="/" className="wordmark" aria-label="VeloAxis — Trang chủ">
            VELOAXIS<span>/</span>
          </Link>
          <nav aria-label="Điều hướng chính">
            <Link
              to="/"
              aria-current={location.pathname === "/" ? "page" : undefined}
            >
              Trang chủ
            </Link>
            <Link
              to="/products?kind=BIKE"
              aria-current={
                location.pathname === "/products" &&
                params.get("kind") === "BIKE"
                  ? "page"
                  : undefined
              }
            >
              Xe đạp
            </Link>
            <Link
              to="/products?kind=ACCESSORY"
              aria-current={
                params.get("kind") === "ACCESSORY" ? "page" : undefined
              }
            >
              Phụ kiện
            </Link>
            <Link
              to="/products?sale_only=true"
              aria-current={
                params.get("sale_only") === "true" ? "page" : undefined
              }
            >
              Khuyến mãi
            </Link>
          </nav>
          <form className="header-search" role="search" onSubmit={search}>
            <input
              key={params.get("q") ?? ""}
              name="q"
              aria-label="Tìm kiếm sản phẩm"
              placeholder="Tìm chiếc xe của bạn…"
              defaultValue={params.get("q") ?? ""}
            />
            <button aria-label="Tìm kiếm">⌕</button>
          </form>
          <Link
            className="header-account"
            to="/account"
            aria-current={location.pathname === "/account" ? "page" : undefined}
          >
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
            <Link className="wordmark" to="/products">
              VELOAXIS<span>/</span>
            </Link>
            <p>Xe đạp & phụ kiện cho hành trình của bạn.</p>
          </div>
          <nav aria-label="Điều hướng chân trang">
            <Link to="/products?kind=BIKE">Xe đạp</Link>
            <Link to="/products?kind=ACCESSORY">Phụ kiện</Link>
            <Link to="/products?sale_only=true">Khuyến mãi</Link>
          </nav>
          <small>VELOAXIS · Băng Đảng Hai Bánh</small>
        </div>
      </footer>
    </>
  );
}
