import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, mutationHeaders } from "@veloaxis/api-client";
import { useAuth } from "../auth/AuthContext";

export function AvatarEditor({ children }: { children: ReactNode }) {
  const { user, setUser } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File>();
  const [preview, show] = useState("");
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  useEffect(() => {
    if (!file) {
      show("");
      return;
    }
    const url = URL.createObjectURL(file);
    show(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  async function choose(next: File) {
    fail("");
    setFile(undefined);
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(next.type) ||
      next.size > 5 * 1024 * 1024
    ) {
      fail("Chọn JPEG, PNG hoặc WebP tối đa 5 MiB.");
      return;
    }
    wait(true);
    try {
      const img = await createImageBitmap(next);
      const pixels = img.width * img.height;
      img.close();
      if (pixels > 25000000) {
        fail("Ảnh vượt quá 25 triệu điểm ảnh.");
        return;
      }
      setFile(next);
    } catch {
      fail("Không đọc được ảnh.");
    } finally {
      wait(false);
    }
  }
  async function save() {
    if (busy) return;
    wait(true);
    fail("");
    try {
      let asset_id: string | null = null;
      if (file) {
        const { data } = await api.POST("/api/v1/media", {
          headers: mutationHeaders,
          body: { purpose: "AVATAR", file: file.name },
          bodySerializer: (body) => {
            const form = new FormData();
            form.set("purpose", body.purpose);
            form.set("file", file);
            return form;
          },
        });
        if (!data || !input.current) return fail("Tải ảnh thất bại.");
        asset_id = data.id;
      }
      const { data } = await api.PATCH("/api/v1/me/avatar", {
        headers: mutationHeaders,
        body: { asset_id },
      });
      if (!data) throw Error();
      setUser(data);
      setFile(undefined);
    } catch {
      fail("Chưa thể cập nhật ảnh. Hãy thử lại.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="avatar-editor">
      {preview ? (
        <img
          className="profile-avatar"
          src={preview}
          alt="Xem trước ảnh đại diện"
        />
      ) : (
        children
      )}
      <input
        type="file"
        hidden
        ref={input}
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const next = e.target.files?.[0];
          e.target.value = "";
          if (next) void choose(next);
        }}
      />
      <button
        type="button"
        aria-label="Đổi ảnh đại diện"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        📷
      </button>
      {file && (
        <button
          type="button"
          disabled={busy}
          onClick={() => setFile(undefined)}
        >
          Hủy ảnh
        </button>
      )}
      {(file || user?.avatar_url) && (
        <button type="button" disabled={busy} onClick={() => void save()}>
          {file ? "Xác nhận thay ảnh" : "Gỡ ảnh"}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
