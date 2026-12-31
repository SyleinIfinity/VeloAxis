import { useEffect, useState } from "react";
import { ApiError } from "@veloaxis/api-client";
import { FormField } from "@veloaxis/ui/FormField";
import { sendOtp, type OtpPurpose } from "./api";

interface OtpFieldProps {
  email: string;
  purpose: OtpPurpose;
  disabled: boolean;
  error?: string;
}

export function OtpField({ email, purpose, disabled, error }: OtpFieldProps) {
  const [round, setRound] = useState(0);
  const [sending, setSending] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [notice, setNotice] = useState("");
  const [failure, setFailure] = useState("");
  const counting = remaining > 0;

  useEffect(() => {
    if (!counting) return;
    const end = Date.now() + 60000;
    const timer = window.setInterval(() => {
      setRemaining(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [counting]);

  async function requestCode() {
    if (sending || counting) return;
    setNotice("");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setFailure("Nhập địa chỉ email hợp lệ trước khi gửi mã.");
      return;
    }
    setSending(true);
    setFailure("");
    try {
      const result = await sendOtp(purpose, email);
      setRound((value) => value + 1);
      setRemaining(60);
      setNotice(result.message);
    } catch (err) {
      setFailure(
        err instanceof ApiError
          ? err.message
          : "Không gửi được mã. Vui lòng thử lại.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="otp-field">
      <FormField
        key={round}
        label="Mã OTP (6 số)"
        name="otp_code"
        autoComplete="one-time-code"
        inputMode="numeric"
        pattern="[0-9]{6}"
        maxLength={6}
        placeholder="Nhập 6 chữ số"
        error={error}
        disabled={disabled}
        required
        action={
          <button
            className="otp-send"
            type="button"
            onClick={() => void requestCode()}
            disabled={disabled || sending || counting}
          >
            {sending
              ? "Đang gửi…"
              : counting
                ? `Gửi lại (${remaining}s)`
                : "Gửi mã OTP"}
          </button>
        }
      />
      {notice && (
        <p className="field-hint" role="status">
          {notice}
        </p>
      )}
      {failure && (
        <p className="field-error" role="alert">
          {failure}
        </p>
      )}
    </div>
  );
}
