import { useState } from "react";

export function ProductImage({
  src,
  alt,
  className = "",
  priority = false,
  thumbnail = false,
}: {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
  thumbnail?: boolean;
}) {
  const [failedSource, setFailedSource] = useState<string>();
  // Only the local demo photos ship multiple widths. Never rewrite signed media URLs.
  const base =
    thumbnail && /^\/catalog\/photos\/[a-z0-9-]+\.png$/.test(src)
      ? src.slice(0, -4)
      : null;
  return !src || failedSource === src ? (
    <div
      className={`image-placeholder ${className}`}
      role={alt ? "img" : undefined}
      aria-hidden={!alt}
      aria-label={alt || undefined}
    >
      {src ? "Ảnh chưa khả dụng" : "Chưa có ảnh"}
    </div>
  ) : (
    <img
      className={className}
      src={src}
      alt={alt}
      width={thumbnail ? 800 : undefined}
      height={thumbnail ? 600 : undefined}
      loading={thumbnail && !priority ? "lazy" : "eager"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      srcSet={
        base
          ? `${base}-400.webp 400w, ${base}-800.webp 800w, ${src} 1448w`
          : undefined
      }
      sizes={
        base
          ? "(max-width: 479px) 94vw, (max-width: 920px) 46vw, 340px"
          : undefined
      }
      onError={() => setFailedSource(src)}
    />
  );
}
