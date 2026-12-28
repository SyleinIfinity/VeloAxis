import { useMutation } from "@tanstack/react-query";
import { inventory, reportIssue } from "../../features/staff/api";
import { ActionResult, StaffPanel } from "../../features/staff/StaffPanel";

export function InventoryPanel() {
  const report = useMutation({ mutationFn: reportIssue });
  return (
    <StaffPanel
      title="Tra cứu tồn kho"
      resource="inventory"
      load={inventory}
      empty="Chưa có dữ liệu tồn kho."
    >
      {(rows) => (
        <>
          <ActionResult action={report} />
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Sản phẩm</th>
                <th>Thực / Giữ / Khả dụng</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.variant_id}>
                  <td>{item.sku}</td>
                  <td>
                    {item.product_name} ({item.product_code})
                  </td>
                  <td>
                    {item.on_hand} / {item.reserved} /{" "}
                    <strong>{item.available}</strong>
                  </td>
                  <td>
                    <button
                      disabled={report.isPending}
                      onClick={() => report.mutate(item.variant_id)}
                    >
                      Báo chênh lệch
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </StaffPanel>
  );
}
