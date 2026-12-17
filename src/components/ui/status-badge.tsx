import type { ReactNode } from "react";

type StatusBadgeProps = {
  variant: "resource";
  status: string;
  children: ReactNode;
  className?: string;
  indicator?: boolean;
};

export function statusBadgeVariant(status: string) {
  const normalized = status.toLowerCase();
  if (["ready", "succeeded", "success", "successful"].includes(normalized)) return "succeeded";
  if (["failed", "failure", "error"].includes(normalized)) return "failed";
  if (["deploying", "verifying", "running", "in_progress", "requested"].includes(normalized))
    return "running";
  if (["approval_required", "awaiting_approval"].includes(normalized)) return "approval_required";
  return "pending";
}

export function StatusBadge(props: StatusBadgeProps) {
  if (props.variant === "resource") {
    const normalizedStatus = props.status.toLowerCase();
    return (
      <span
        className={`status status-${normalizedStatus} ${props.indicator === false ? "status-no-icon" : ""} ${props.className ?? ""}`}
      >
        {props.indicator === false ? null : <span className="status-icon" aria-hidden="true" />}
        {props.children}
      </span>
    );
  }
}
