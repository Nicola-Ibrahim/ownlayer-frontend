import { buttonClassName } from "@/components/ui/button";
import type { ProjectRepository } from "@/lib/api/contracts";
import type { CustomerServer } from "@/lib/api/infrastructure";
import type { ProjectService } from "@/lib/api/services";

export function HostingArchitectureReview({
  repository,
  service,
  revision,
  servers,
  developmentServerId,
  productionServerId,
  developmentDomain,
  productionDomain,
  busy,
  canManage,
  onPublish,
  onBack,
}: {
  repository: ProjectRepository | undefined;
  service: ProjectService | undefined;
  revision: string | null | undefined;
  servers: CustomerServer[];
  developmentServerId: string;
  productionServerId: string;
  developmentDomain: string;
  productionDomain: string;
  busy: boolean;
  canManage: boolean;
  onPublish: () => void;
  onBack: () => void;
}) {
  const verifiedServerCount = servers.filter((server) => server.status === "verified").length;
  const environments = [
    {
      label: "Development",
      serverId: developmentServerId,
      domain: developmentDomain,
      delivery: "Automatic delivery",
    },
    {
      label: "Production",
      serverId: productionServerId,
      domain: productionDomain,
      delivery: "Separate approval",
    },
  ];
  const details = [
    ["Repository", repository?.slug ?? "Connected repository"],
    [
      "Runtime",
      service
        ? `${service.specification.service_name} · ${service.specification.port} · customer VPS`
        : "Registered service · customer VPS",
    ],
    ["Revision", revision?.slice(0, 7) ?? "Verified source"],
    ["Delivery", repository?.provider === "github" ? "GitHub Actions" : "Connected provider workflow"],
  ];

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,720px)_minmax(280px,352px)] items-start gap-6 max-[1100px]:grid-cols-1">
      <section
        className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none m-0 grid gap-3 p-[18px]"
        aria-labelledby="architecture-review-title"
      >
        <div className="grid min-w-0 gap-[14px] rounded-xl border border-ownlayer-border bg-ownlayer-subtle p-[18px]">
          <h2 className="m-0 text-lg" id="architecture-review-title">
            Customer-owned delivery
          </h2>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_20px_minmax(0,1fr)_20px_minmax(0,1fr)] items-center gap-2">
            <div className="grid min-h-[74px] min-w-0 content-center gap-[5px] rounded-xl border border-ownlayer-border bg-ownlayer-surface p-3">
              <strong>Repository</strong>
              <span className="overflow-hidden text-ellipsis whitespace-nowrap text-xs text-ownlayer-muted">
                {repository?.provider === "github"
                  ? `GitHub · ${repository.default_branch}`
                  : (repository?.slug ?? "Connected source")}
              </span>
            </div>
            <span className="text-center text-xl text-ownlayer-muted" aria-hidden="true">
              →
            </span>
            <div className="grid min-h-[74px] min-w-0 content-center gap-[5px] rounded-xl border border-ownlayer-border bg-ownlayer-surface p-3">
              <strong>Build</strong>
              <span className="overflow-hidden text-ellipsis whitespace-nowrap text-xs text-ownlayer-muted">
                {repository?.provider === "github" ? "GitHub Actions" : "Connected workflow"}
              </span>
            </div>
            <span className="text-center text-xl text-ownlayer-muted" aria-hidden="true">
              →
            </span>
            <div className="grid min-h-[74px] min-w-0 content-center gap-[5px] rounded-xl border border-ownlayer-border bg-ownlayer-surface p-3">
              <strong>Hosts</strong>
              <span className="overflow-hidden text-ellipsis whitespace-nowrap text-xs text-ownlayer-muted">
                {verifiedServerCount} verified VPS
              </span>
            </div>
          </div>
        </div>
        <div className="grid min-w-0 grid-cols-2 gap-3">
          {environments.map((environment) => {
            const server = servers.find((item) => item.server_id === environment.serverId);
            return (
              <section
                key={environment.label}
                className="grid min-w-0 gap-2 rounded-xl border border-ownlayer-border bg-ownlayer-subtle p-4"
              >
                <h3>{environment.label}</h3>
                <p className="m-0 break-words text-[13px] text-ownlayer-muted">
                  {environment.domain || "Domain not configured"}
                </p>
                <span className="justify-self-start rounded-md bg-ownlayer-success-subtle px-2 py-[7px] text-xs text-ownlayer-success">
                  ✓ Verified server
                </span>
                <strong className="text-[13px]">{environment.delivery}</strong>
                {server && <small className="text-[11px] text-ownlayer-muted">{server.name}</small>}
              </section>
            );
          })}
        </div>
        <aside className="grid min-w-0 gap-[6px] rounded-lg bg-ownlayer-info-subtle p-[14px] text-[13px]">
          <strong className="text-ownlayer-info">Review in GitHub before deployment</strong>
          <p className="m-0 leading-[1.4]">
            Ownlayer creates a configuration pull request. It does not apply the proposed changes
            automatically.
          </p>
        </aside>
        <div className="flex flex-wrap gap-3">
          <button className={buttonClassName("primary")} onClick={onPublish} disabled={busy || !canManage}>
            Create configuration PR
          </button>
          <button className={buttonClassName("secondary")} type="button" onClick={onBack}>
            Back
          </button>
        </div>
      </section>
      <aside className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none m-0 grid gap-3 p-6">
        <h2 className="m-0 text-lg">Configuration summary</h2>
        <p>Selected blueprint details.</p>
        {details.map(([label, value]) => (
          <div className="grid min-w-0 gap-1 border-t border-ownlayer-border pt-3" key={label}>
            <span className="text-xs text-ownlayer-muted">{label}</span>
            <strong className="break-words text-sm font-medium">{value}</strong>
          </div>
        ))}
      </aside>
    </div>
  );
}
