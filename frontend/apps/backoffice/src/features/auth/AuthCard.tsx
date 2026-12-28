import { useId, type PropsWithChildren } from "react";

export function AuthCard({
  title,
  children,
}: PropsWithChildren<{ title: string }>) {
  const id = useId();
  return (
    <section className="auth-card" aria-labelledby={id}>
      <h1 id={id}>{title}</h1>
      {children}
    </section>
  );
}
