import "./office-auth.css";
import { Outlet } from "react-router";
import { storefrontUrl } from "../app/config";

export function OfficeAuthLayout() {
  return (
    <main className="office-auth">
      <div className="office-panel">
        <header className="office-brand">
          <img src="/media/brand/veloaxis.svg" alt="" width="58" height="58" />
          <div><strong>VeloAxis</strong><span>Cổng nhân viên và quản trị</span></div>
        </header>
        <Outlet />
      </div>
      <a className="office-return" href={storefrontUrl}>← Về cửa hàng</a>
    </main>
  );
}
