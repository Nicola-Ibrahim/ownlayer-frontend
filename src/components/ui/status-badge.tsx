import type { ReactNode } from "react";

type StatusBadgeProps =
  | { variant: "resource"; status: string; children: ReactNode }
  | { variant: "tag"; tone?: "good" | "bad"; children: ReactNode };

export function StatusBadge(props: StatusBadgeProps) {
  if (props.variant === "resource")
    return <span className={`status status-${props.status}`}>{props.children}</span>;

  const toneClass = props.tone === "good" ? "preview-good" : props.tone === "bad" ? "preview-bad" : "";
  return <span className={`tag ${toneClass}`}>{props.children}</span>;
}
