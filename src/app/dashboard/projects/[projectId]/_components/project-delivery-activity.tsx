import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge, statusBadgeVariant } from "@/components/ui/status-badge";

export type ProjectDeliveryRow = {
  id: string;
  title: string;
  summary: string;
  commit: string;
  status: string;
  createdAt: string | null;
  href: string;
};

function isGitHubPullRequestUrl(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname === "github.com" &&
      /^\/[^/]+\/[^/]+\/pull\/\d+/.test(url.pathname)
    );
  } catch {
    return false;
  }
}

export function ProjectDeliveryActivity({
  projectId,
  rows,
  loading,
  error,
}: {
  projectId: string;
  rows: ProjectDeliveryRow[];
  loading: boolean;
  error: string;
}) {
  return (
    <section className="mt-6 min-w-0" aria-labelledby="overview-delivery-heading">
      <header className="mb-[10px] flex min-h-[34px] items-center justify-between">
        <h2 className="text-sm" id="overview-delivery-heading">
          Recent delivery
        </h2>
        <Link className="text-[11px] text-ownlayer-brand" href={`/dashboard/projects/${projectId}/delivery`}>
          View delivery ›
        </Link>
      </header>
      <div className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none min-h-[122px] p-0">
        {error ? (
          <p role="status">{error}</p>
        ) : loading ? (
          <p role="status">Loading delivery history…</p>
        ) : rows.length ? (
          <ul className="m-0 grid min-w-0 list-none gap-0 p-0">
            {rows.slice(0, 2).map((row) => {
              const external = isGitHubPullRequestUrl(row.href);
              return (
                <li
                  className="grid min-w-0 min-h-[60px] grid-cols-[19px_minmax(0,320px)_minmax(100px,1fr)_96px_18px] items-center gap-[14px] border-b border-ownlayer-border px-4 py-[6px] last:border-b-0 max-[740px]:flex max-[740px]:flex-col max-[740px]:items-start max-[740px]:gap-3 max-[740px]:px-4 max-[740px]:py-3"
                  key={row.id}
                >
                  <span className="nav-icon icon-delivery-card text-ownlayer-muted" aria-hidden="true" />
                  <div className="grid min-w-0 gap-1 max-[740px]:w-full">
                    {external ? (
                      <a
                        className="overflow-hidden text-ellipsis whitespace-nowrap text-[13px] text-ownlayer-text"
                        href={row.href}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {row.title}
                      </a>
                    ) : (
                      <Link
                        className="overflow-hidden text-ellipsis whitespace-nowrap text-[13px] text-ownlayer-text"
                        href={`/dashboard/projects/${projectId}/delivery`}
                      >
                        {row.title}
                      </Link>
                    )}
                    <small className="overflow-hidden text-ellipsis whitespace-nowrap text-[10px] text-ownlayer-muted max-[740px]:whitespace-normal">
                      {row.summary}
                    </small>
                  </div>
                  <code className="overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[10px] text-ownlayer-muted">
                    {row.commit}
                  </code>
                  <StatusBadge
                    variant="resource"
                    status={statusBadgeVariant(row.status)}
                    indicator={false}
                    className="h-[26px] w-[96px] justify-center gap-0 px-2 py-0 text-[11px] max-[740px]:!flex max-[740px]:!h-auto max-[740px]:!w-full max-[740px]:!min-h-[15px] max-[740px]:!justify-center max-[740px]:!border-0 max-[740px]:!px-0 max-[740px]:!py-0 max-[740px]:!text-[11px]"
                  >
                    {row.status.replaceAll("_", " ")}
                  </StatusBadge>
                  <span
                    className="text-lg leading-[25px] text-ownlayer-muted max-[740px]:mt-[-12px] max-[740px]:self-end"
                    aria-hidden="true"
                  >
                    ›
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState compact>No delivery activity has been recorded yet.</EmptyState>
        )}
      </div>
    </section>
  );
}
