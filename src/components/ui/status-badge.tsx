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
    const variant = statusBadgeVariant(props.status);
    const badgeColor = {
      succeeded: "bg-ownlayer-success-subtle text-ownlayer-success",
      failed: "bg-ownlayer-danger-subtle text-ownlayer-danger",
      running: "bg-ownlayer-info-subtle text-ownlayer-info",
      approval_required: "bg-ownlayer-warning-subtle text-ownlayer-warning",
      pending: "bg-ownlayer-surface-subtle text-ownlayer-muted",
    }[variant];
    const iconClassName =
      variant === "running"
        ? "border border-current border-r-transparent bg-transparent motion-reduce:animate-none"
        : "bg-current";
    return (
      <span
        className={`status status-${normalizedStatus} inline-flex items-center gap-2 whitespace-nowrap rounded-[5px] border border-transparent px-2 py-1 text-xs font-medium capitalize ${badgeColor} ${props.className ?? ""}`}
      >
        {props.indicator === false ? null : (
          <span
            className={`inline-grid h-[6px] w-[6px] flex-[0_0_6px] place-items-center rounded-full ${iconClassName} ${variant === "running" ? "animate-[spin_900ms_linear_infinite]" : ""}`}
            aria-hidden="true"
          />
        )}
        {props.children}
      </span>
    );
  }
}
