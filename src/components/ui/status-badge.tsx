import type { ReactNode } from "react";

type StatusBadgeProps = { variant: "resource"; status: string; children: ReactNode };

export function StatusBadge(props: StatusBadgeProps) {
  if (props.variant === "resource") {
    const normalizedStatus = props.status.toLowerCase();
    const icon = ["ready", "succeeded", "active"].includes(normalizedStatus)
      ? "✓"
      : ["failed", "cleanup_failed"].includes(normalizedStatus)
        ? "!"
        : ["provisioning", "deleting", "running", "in_progress"].includes(normalizedStatus)
          ? "◌"
          : "•";
    return (
      <span className={`status status-${normalizedStatus}`}>
        <span className="status-icon" aria-hidden="true">
          {icon}
        </span>
        {props.children}
      </span>
    );
  }
}
