import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import type { Environment, ManagedDeployment } from "@/lib/api/contracts";
import type { CustomerServer } from "@/lib/api/infrastructure";
import type { ProjectService } from "@/lib/api/services";
import { StatusBadge, statusBadgeVariant } from "@/components/ui/status-badge";

export function ProjectEnvironmentList({
  projectId,
  environments,
  services,
  servers,
  deployments,
}: {
  projectId: string;
  environments: Environment[];
  services: ProjectService[];
  servers: CustomerServer[];
  deployments: ManagedDeployment[];
}) {
  if (!environments.length) return <EmptyState compact>No environments configured yet.</EmptyState>;

  return (
    <div className="overflow-hidden rounded-lg border border-ownlayer-border bg-ownlayer-surface">
      {environments.map((environment) => {
        const server = servers.find((item) => item.server_id === environment.customer_server_id);
        const activeRelease = services
          .flatMap((service) =>
            service.active_releases
              .filter((release) => release.environment_id === environment.id)
              .map((release) => ({ service, release })),
          )
          .at(0);
        const releaseDeployment = activeRelease
          ? deployments.find((item) => item.id === activeRelease.release.deployment_id)
          : undefined;

        return (
          <article
            className="grid min-w-0 min-h-[86px] grid-cols-[34px_minmax(0,1.15fr)_minmax(0,1.1fr)_auto] items-center gap-[14px] border-b border-ownlayer-border px-4 py-3 last:border-b-0 max-[740px]:min-h-0 max-[740px]:grid-cols-1 max-[740px]:items-start max-[740px]:gap-3 max-[740px]:px-4 max-[740px]:py-4"
            key={environment.id}
          >
            <span
              className="grid min-w-0 h-[34px] w-[34px] flex-none place-items-center rounded-md bg-ownlayer-surface-raised text-ownlayer-muted max-[740px]:h-[18px] max-[740px]:w-full max-[740px]:rounded-lg max-[740px]:bg-ownlayer-surface-hover"
              aria-hidden="true"
            >
              <span className="nav-icon icon-environment" />
            </span>
            <div className="grid min-w-0 gap-[3px] max-[740px]:gap-[2px]">
              <h3 className="m-0 overflow-hidden text-ellipsis whitespace-nowrap text-xs font-medium max-[740px]:text-sm">
                {environment.name}
              </h3>
              <p className="mono m-0 overflow-hidden text-ellipsis whitespace-nowrap text-[10px] text-ownlayer-muted max-[740px]:text-[11px]">
                {environment.domain ?? "Endpoint not assigned"}
              </p>
              <small className="overflow-hidden text-ellipsis whitespace-nowrap text-[10px] text-ownlayer-muted max-[740px]:text-[11px]">
                {environment.customer_server_id && server
                  ? `${server.name} · ${server.status.replaceAll("_", " ")}`
                  : "No server assigned"}
              </small>
            </div>
            <div className="grid min-w-0 gap-[3px]">
              {activeRelease ? (
                <Link
                  className="overflow-hidden text-ellipsis whitespace-nowrap font-mono text-xs font-medium text-ownlayer-text"
                  href={`/dashboard/projects/${projectId}/delivery`}
                >
                  {releaseDeployment
                    ? `${activeRelease.service.specification.service_name} · ${releaseDeployment.source_commit_sha.slice(0, 7)}`
                    : `Active release · ${activeRelease.service.specification.service_name}`}
                </Link>
              ) : (
                <strong>No active release</strong>
              )}
              <small className="overflow-hidden text-ellipsis whitespace-nowrap text-[10px] text-ownlayer-muted max-[740px]:text-[11px]">
                {environment.lifetime === "persistent" ? "Persistent" : "Temporary preview"}
              </small>
            </div>
            <div className="max-[740px]:w-full">
              <StatusBadge
                variant="resource"
                status={releaseDeployment ? statusBadgeVariant(releaseDeployment.status) : "pending"}
                indicator={false}
                className="h-[26px] w-[92px] justify-center gap-0 px-2 py-0 text-[11px] max-[740px]:!flex max-[740px]:!h-auto max-[740px]:!w-full max-[740px]:!min-h-[15px] max-[740px]:!justify-start max-[740px]:!border-0 max-[740px]:!px-2 max-[740px]:!py-0 max-[740px]:!text-[11px]"
              >
                {releaseDeployment ? releaseDeployment.status.replaceAll("_", " ") : "No release"}
              </StatusBadge>
            </div>
          </article>
        );
      })}
    </div>
  );
}
