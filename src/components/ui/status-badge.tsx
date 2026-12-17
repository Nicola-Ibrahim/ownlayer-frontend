import type { ReactNode } from "react";

type StatusBadgeProps = {
  variant: "resource";
  status: string;
  children: ReactNode;
  className?: string;
  indicator?: boolean;
};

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
