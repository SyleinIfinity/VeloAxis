import { useState } from "react";

export function ProductImage({
  src,
  alt,
  className = "",
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failedSource, setFailedSource] = useState<string>();
  return !src || failedSource === src ? (
    <div
      className={`image-placeholder ${className}`}
      role="img"
      aria-label={alt}
    >
      Ảnh chưa khả dụng
    </div>
  ) : (
    <img
      className={className}
      src={src}
      alt={alt}
      onError={() => setFailedSource(src)}
    />
  );
}
