import Link from "next/link";
import type { Operation, Resource } from "@/lib/api/contracts";
import { StatusBadge } from "@/components/ui/status-badge";

function formatRemaining(value: string, now: number) {
  const remaining = Date.parse(value) - now;
  if (remaining <= 0) return "Expired";
  const minutes = Math.floor(remaining / 60_000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days) return `Expires in ${days}d ${hours % 24}h`;
  if (hours) return `Expires in ${hours}h ${minutes % 60}m`;
  return `Expires in ${minutes}m`;
}

export function ResourceCard({
  projectId,
  now,
  resource,
  environmentName,
  operation,
  streamState,
  onRetryStream,
}: {
  projectId: string;
  now: number;
  resource: Resource;
  environmentName: string;
  operation?: Operation;
  streamState?: string;
  onRetryStream: (operationId: string) => void;
}) {
  const resourceUrl = `/dashboard/projects/${projectId}/resources/${resource.id}`;

  return (
    <article className="grid min-w-0 gap-1.5 rounded-lg border border-ownlayer-border bg-ownlayer-background p-3">
      <div className="grid min-w-0 items-start gap-1.5">
        <div className="min-w-0">
          <Link href={resourceUrl}>
            <strong className="break-words text-xs font-medium text-ownlayer-text">
              {resource.display_name}
            </strong>
          </Link>
        </div>
        <StatusBadge
          className="w-[120px] min-h-8 justify-self-start"
          indicator={false}
          variant="resource"
          status={resource.status}
        >
          {resource.status === "ready" ? "✓ Ready" : resource.status.replaceAll("_", " ")}
        </StatusBadge>
      </div>
      <p className="m-0 text-[11px] leading-4 text-ownlayer-muted">
        {environmentName} · {resource.template_id.replaceAll("_", " ")} · {resource.size_id}
      </p>
      <p className="m-0 text-[11px] leading-4 text-ownlayer-text">
        {formatRemaining(resource.expires_at, now)}
      </p>
      {operation && (
        <div
          className={`operation-${operation.status} mb-[9px] rounded-[5px] border border-ownlayer-border bg-[color-mix(in_srgb,var(--color-border)_50%,var(--color-surface))] px-[11px] py-[9px] text-[11px] text-ownlayer-muted wrap-anywhere`}
        >
          Operation {operation.action} · {operation.status}
          {operation.error_code ? ` · ${operation.error_code}` : ""} · attempt {operation.attempts} · updates{" "}
          {streamState ?? "not connected"}
          {["unavailable", "timed out"].includes(streamState ?? "") && (
            <button type="button" onClick={() => onRetryStream(operation.id)}>
              Retry updates
            </button>
          )}
        </div>
      )}
      {resource.failure_code && (
        <div
          className="mb-[9px] rounded-[5px] border border-ownlayer-border bg-ownlayer-danger-subtle px-[11px] py-[9px] text-[11px] text-ownlayer-danger wrap-anywhere"
          role="status"
        >
          Provisioning or cleanup needs attention · {resource.failure_code}. The resource remains tracked.
        </div>
      )}
      <Link
        className="mt-2 flex min-h-11 w-[152px] items-center justify-center rounded-lg border border-ownlayer-border bg-ownlayer-surface text-xs font-medium text-ownlayer-text no-underline"
        href={resourceUrl}
      >
        View resource
      </Link>
    </article>
  );
}
