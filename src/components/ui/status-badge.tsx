import type { ReactNode } from "react";

type StatusBadgeProps = { variant: "resource"; status: string; children: ReactNode };

export function StatusBadge(props: StatusBadgeProps) {
  if (props.variant === "resource") {
    const normalizedStatus = props.status.toLowerCase();
    return (
      <span className={`status status-${normalizedStatus}`}>
        <span className="status-icon" aria-hidden="true" />
        {props.children}
      </span>
    );
  }
}
