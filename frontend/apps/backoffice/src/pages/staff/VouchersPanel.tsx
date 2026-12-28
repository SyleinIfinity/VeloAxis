import { useMutation, useQueryClient } from "@tanstack/react-query";
import { releases, pauseRelease } from "../../features/staff/api";
import { ActionResult, StaffPanel } from "../../features/staff/StaffPanel";

export function VouchersPanel() {
  const client = useQueryClient();
  const pause = useMutation({
    mutationFn: pauseRelease,
    onSuccess: () =>
      client.invalidateQueries({ queryKey: ["staff", "voucher-releases"] }),
  });
  return (
    <StaffPanel
      title="Đợt voucher được phân công"
      resource="voucher-releases"
      load={releases}
      empty="Chưa có đợt voucher được phân công."
    >
      {(rows) => (
        <>
          <ActionResult action={pause} />
          <ul>
            {rows.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>
                    {item.release_code} · {item.title}
                  </strong>{" "}
                  ({item.status})
                  <p>
                    {item.channel} · Đã cấp {item.issued_count}/{item.quota} ·
                    Đang giữ {item.held_count} · Đã dùng {item.used_count}
                  </p>
                </div>
                {item.status === "ACTIVE" && (
                  <button
                    disabled={pause.isPending}
                    onClick={() =>
                      pause.mutate({ id: item.id, version: item.version })
                    }
                  >
                    Tạm dừng cấp mới
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </StaffPanel>
  );
}
