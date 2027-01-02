import { useEffect, useState } from "react";
import { api, mutationHeaders } from "@veloaxis/api-client";
import {
  liveResult,
  errorMessage,
  useAdminAccessError,
} from "../admin/components/AdminLiveUI";

type Purpose = "BRAND" | "CATEGORY" | "PRODUCT";
export function AssetImage({
  assetId,
  alt = "",
  square = false,
  thumbnail = false,
}: {
  assetId?: string | null;
  alt?: string;
  square?: boolean;
  thumbnail?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    setFailed(false);
    setRetry(0);
  }, [assetId]);
  const url = assetId
    ? "/api/v1/media/" +
      encodeURIComponent(assetId) +
      "/raw" +
      (retry ? "?retry=" + retry : "")
    : "";
  return (
    <div className={"catalog-asset" + (square ? " square" : "")}>
      {url && !failed ? (
        <img
          src={url}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <span>{failed ? "Không tải được ảnh" : "Chưa có ảnh"}</span>
      )}
      {failed && !thumbnail && (
        <button
          className="admin-button"
          type="button"
          onClick={() => {
            setFailed(false);
            setRetry((n) => n + 1);
          }}
        >
          Thử lại ảnh
        </button>
      )}
    </div>
  );
}

export function MediaPicker({
  purpose,
  targetId,
  value,
  onChange,
  square,
  removable = true,
  onBusy,
}: {
  purpose: Purpose;
  targetId?: string;
  value?: string | null;
  onChange: (id: string | null) => void;
  square?: boolean;
  removable?: boolean;
  onBusy?: (busy: boolean) => void;
}) {
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const [message, setMessage] = useState("");
  useAdminAccessError(failure);
  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  async function upload() {
    if (!file || busy) return;
    setBusy(true);
    onBusy?.(true);
    setFailure(null);
    setMessage("");
    try {
      if (
        !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
        file.size > 5 * 1024 * 1024 ||
        file.size === 0
      )
        throw new Error("Chỉ nhận PNG, JPEG, WebP, tối đa 5 MiB.");
      const bitmap = await createImageBitmap(file).catch(() => {
        throw new Error(
          "Không đọc được ảnh. Chọn lại tệp PNG, JPEG hoặc WebP hợp lệ.",
        );
      });
      const pixels = bitmap.width * bitmap.height;
      bitmap.close();
      if (pixels > 25_000_000)
        throw new Error("Ảnh vượt quá 25 triệu điểm ảnh.");
      const form = new FormData();
      form.append("file", file);
      form.append("purpose", purpose);
      if (targetId) form.append("target_id", targetId);
      const data = liveResult(
        await api.POST("/api/v1/media", {
          headers: mutationHeaders,
          body: { file: file.name, purpose, target_id: targetId },
          bodySerializer: () => form,
        }),
        "Không tải được ảnh.",
      );
      onChange(data.id);
      setFile(undefined);
      setMessage("Đã tải tệp. Cần lưu liên kết để gắn ảnh.");
    } catch (error) {
      setFailure(error);
      setMessage(
        error instanceof Error &&
          error.name !== "ApiError" &&
          !(error instanceof TypeError)
          ? error.message
          : errorMessage(error),
      );
    } finally {
      setBusy(false);
      onBusy?.(false);
    }
  }
  return (
    <div className="catalog-media-picker">
      <AssetImage assetId={value} square={square} alt="Ảnh hiện chọn" />
      {preview && (
        <div className={"catalog-asset" + (square ? " square" : "")}>
          <img src={preview} alt="Xem trước tệp mới" />
        </div>
      )}
      <label className="admin-field">
        <span>Chọn ảnh PNG/JPEG/WebP (≤ 5 MiB)</span>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={busy}
          onChange={(e) => {
            setFile(e.target.files?.[0]);
            setMessage("");
            setFailure(null);
            e.currentTarget.value = "";
          }}
        />
      </label>
      <div className="admin-live-actions">
        <button
          type="button"
          className="admin-button"
          disabled={!file || busy}
          onClick={() => void upload()}
        >
          {busy ? "Đang tải tệp…" : failure ? "Thử lại tệp" : "Tải tệp"}
        </button>
        {file && (
          <button
            type="button"
            className="admin-button"
            disabled={busy}
            onClick={() => {
              setFile(undefined);
              setFailure(null);
              setMessage("");
            }}
          >
            Bỏ tệp mới
          </button>
        )}
        {value && removable && (
          <button
            type="button"
            className="admin-button"
            disabled={busy}
            onClick={() => onChange(null)}
          >
            Gỡ ảnh
          </button>
        )}
      </div>
      {message && <p role={failure ? "alert" : "status"}>{message}</p>}
    </div>
  );
}
