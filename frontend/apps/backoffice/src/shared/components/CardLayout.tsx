import type { PropsWithChildren } from "react";

type Props = PropsWithChildren<{ className: string; title?: string }>;

export function CardLayout({ className, title, children }: Props) {
  return (
    <section className={className}>
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}
