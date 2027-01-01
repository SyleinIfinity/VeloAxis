import {
  lastSupportPage,
  type ConversationPage,
} from "@veloaxis/api-client/support";

export function SupportPager({
  queue,
  onChange,
  disabled,
}: {
  queue: ConversationPage;
  onChange: (page: number) => void;
  disabled: boolean;
}) {
  const last = lastSupportPage(queue);
  if (last === 1) return null;

  return (
    <nav className="support-pages" aria-label="Phân trang tư vấn">
      <button
        type="button"
        disabled={disabled || queue.page <= 1}
        onClick={() => onChange(queue.page - 1)}
      >
        Trước
      </button>
      <span aria-live="polite">
        Trang {queue.page} / {last}
      </span>
      <button
        type="button"
        disabled={disabled || queue.page >= last}
        onClick={() => onChange(queue.page + 1)}
      >
        Sau
      </button>
    </nav>
  );
}
