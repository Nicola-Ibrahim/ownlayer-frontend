import type { TerraformRun } from "@/lib/api/terraform";

export const terraformFormClassName =
  "grid min-w-0 gap-3 rounded-lg border border-ownlayer-border bg-ownlayer-surface-subtle p-[15px] [&_h3]:mt-1 [&_h3]:text-[13px] [&_p]:text-[11px] [&_p]:leading-[1.55] [&_p]:text-ownlayer-muted [&_label]:grid [&_label]:min-w-0 [&_label]:gap-[5px] [&_label]:text-xs [&_label_small]:text-[10px] [&_label_small]:text-ownlayer-muted [&_input]:min-h-[38px] [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-ownlayer-border [&_input]:bg-ownlayer-surface [&_input]:px-3 [&_input]:py-2 [&_input]:text-ownlayer-text [&_select]:min-h-[38px] [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-ownlayer-border [&_select]:bg-ownlayer-surface [&_select]:px-3 [&_select]:py-2 [&_select]:text-ownlayer-text [&_textarea]:min-h-[78px] [&_textarea]:w-full [&_textarea]:min-w-0 [&_textarea]:resize-y [&_textarea]:rounded-md [&_textarea]:border [&_textarea]:border-ownlayer-border [&_textarea]:bg-ownlayer-surface [&_textarea]:px-3 [&_textarea]:py-2 [&_textarea]:font-mono [&_textarea]:text-[11px] [&_textarea]:text-ownlayer-text [&_button]:justify-self-start";

export const isActiveTerraformRun = (run: TerraformRun) =>
  run.status === "pending" ||
  run.status === "running" ||
  run.status === "approved" ||
  run.status === "applying";

export const terraformRunLabel = (status: TerraformRun["status"]) =>
  status === "pending"
    ? "Queued"
    : status === "running"
      ? "Preparing plan"
      : status === "planned"
        ? "Awaiting approval"
        : status === "approved"
          ? "Approved"
          : status === "applying"
            ? "Applying"
            : status === "succeeded"
              ? "Completed"
              : status === "stale"
                ? "Plan expired"
                : "Failed";

export function formatTerraformDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "unknown"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}
