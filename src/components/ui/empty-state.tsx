import type { ReactNode } from "react";

export function EmptyState({
  children,
  compact = false,
  as: Element = "p",
}: {
  children: ReactNode;
  compact?: boolean;
  as?: "div" | "p";
}) {
  return (
    <Element
      className={`rounded-md border border-dashed border-ownlayer-border px-4 text-center text-xs text-ownlayer-muted ${compact ? "py-4" : "py-7"}`}
    >
      {children}
    </Element>
  );
}
