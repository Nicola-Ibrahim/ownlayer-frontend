import { buttonClassName } from "@/components/ui/button";
import Link from "next/link";
import type { ConfigurationPullRequestStatus, HostingBlueprint } from "@/lib/api/hosting";
import type { ProjectOnboarding } from "@/lib/api/repositories";
import type { ProjectRepository } from "@/lib/api/contracts";
import type { ProjectService } from "@/lib/api/services";

type HostingExecutionStatusProps = {
  projectId: string;
  onboarding: ProjectOnboarding;
  repository: ProjectRepository | undefined;
  service: ProjectService | undefined;
  blueprint: HostingBlueprint | undefined;
  pullRequest: ConfigurationPullRequestStatus | null;
  sourceReady: boolean;
  onRefresh: () => void;
  refreshing: boolean;
};

function displayStatus(status: string | null | undefined) {
  if (!status) return "Not reported";
  return status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

type StatusKind = "complete" | "current" | "pending" | "running" | "failed" | "cancelled";

function StatusTag({ status }: { status: StatusKind }) {
  const styles = {
    complete: "bg-ownlayer-success-subtle text-ownlayer-success",
    current: "bg-ownlayer-info-subtle text-ownlayer-info",
    pending: "bg-ownlayer-surface-hover text-ownlayer-muted",
    running: "bg-ownlayer-info-subtle text-ownlayer-info",
    failed: "bg-ownlayer-danger-subtle text-ownlayer-danger",
    cancelled: "bg-ownlayer-surface-hover text-ownlayer-muted",
  };
  const labels = {
    complete: "✓ Complete",
    current: "Current",
    pending: "• Pending",
    running: "↻ Running",
    failed: "! Failed",
    cancelled: "Cancelled",
  };
  return (
    <span
      className={`inline-flex h-8 min-w-[128px] items-center rounded-[6px] px-2 text-[12px] font-medium leading-[17px] ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}

export function HostingExecutionStatus({
  projectId,
  onboarding,
  repository,
  service,
  blueprint,
  pullRequest,
  sourceReady,
  onRefresh,
  refreshing,
}: HostingExecutionStatusProps) {
  const accepted = ["configuration_accepted", "delivery_configured", "complete"].includes(onboarding.stage);
  const deliveryConfigured = ["delivery_configured", "complete"].includes(onboarding.stage);
  const sourceComplete =
    sourceReady ||
    [
      "source_ready",
      "blueprint_selected",
      "configuration_proposed",
      "configuration_accepted",
      "delivery_configured",
      "complete",
    ].includes(onboarding.stage);
  const servicesComplete = !!onboarding.service_id;
  const infrastructureComplete = !!onboarding.development_server_id && !!onboarding.production_server_id;
  const architectureComplete = accepted;
  const launchComplete = onboarding.stage === "complete";
  const steps = [
    { label: "Source", complete: sourceComplete },
    { label: "Services", complete: servicesComplete },
    { label: "Infrastructure", complete: infrastructureComplete },
    { label: "Architecture review", complete: architectureComplete },
    { label: "Launch", complete: launchComplete, current: !launchComplete },
  ];
  const prComplete = accepted && (pullRequest?.merged ?? true);
  const devStatus = onboarding.development_server_configuration_status;
  const prodStatus = onboarding.production_server_configuration_status;
  const statusKind = (status: string | null | undefined): StatusKind => {
    if (status === "running") return "running";
    if (status === "succeeded" || status === "complete" || status === "completed") return "complete";
    if (status === "failed") return "failed";
    if (status === "cancelled") return "cancelled";
    return "pending";
  };
  const deliveryLabel = repository
    ? repository.provider === "github"
      ? "GitHub Actions"
      : displayStatus(repository.provider)
    : "Not reported";

  return (
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10 grid content-start gap-6">
      <header className="flex min-h-[66px] items-start justify-between gap-4">
        <div>
          <h1 className="mb-1 text-[30px] font-semibold leading-[36px] tracking-[-.04em]">
            Hosting setup status
          </h1>
          <p className="text-[14px] leading-[1.35] text-ownlayer-muted">
            Follow reported server preparation and delivery configuration status.
          </p>
        </div>
        <button className={buttonClassName("secondary", "h-11")} onClick={onRefresh} disabled={refreshing}>
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </header>

      <ol className="m-0 grid min-w-0 list-none grid-cols-5 gap-3 p-0 max-[900px]:grid-cols-2 max-[560px]:grid-cols-1">
        {steps.map((step) => (
          <li
            className={`flex min-h-[62px] min-w-0 items-center gap-3 rounded-[9px] border border-ownlayer-border px-3 ${step.current ? "bg-ownlayer-info-subtle" : "bg-ownlayer-surface"}`}
            key={step.label}
          >
            <span
              className={`grid min-w-0 size-8 shrink-0 place-items-center rounded-full text-[14px] font-semibold ${step.complete ? "bg-ownlayer-success-subtle text-ownlayer-success" : step.current ? "bg-ownlayer-success-subtle text-ownlayer-success" : "bg-ownlayer-surface-hover text-ownlayer-muted"}`}
              aria-hidden="true"
            >
              {step.complete ? "✓" : step.current ? "5" : "·"}
            </span>
            <span className="grid min-w-0 gap-0.5">
              <span className="truncate text-[13px] font-semibold leading-[1.35]">{step.label}</span>
              <span
                className={`text-[12px] leading-[1.35] ${step.complete ? "text-ownlayer-success" : "text-ownlayer-muted"}`}
              >
                {step.complete ? "Complete" : step.current ? "Current" : "Pending"}
              </span>
            </span>
          </li>
        ))}
      </ol>

      <div className="grid min-w-0 grid-cols-[minmax(0,720fr)_minmax(0,352fr)] items-start gap-6 max-[900px]:grid-cols-1">
        <section className="grid min-w-0 content-start gap-0 rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4">
          <h2 className="mb-2 text-[18px] font-semibold leading-[1.35]">
            Delivery environment configuration
          </h2>
          <div className="grid min-w-0 gap-0">
            <StatusRow
              title="Configuration pull request"
              description={
                prComplete
                  ? "Merged revision accepted."
                  : pullRequest
                    ? `Pull request #${pullRequest.pull_request_number} · ${displayStatus(pullRequest.state)}`
                    : "Configuration review status is not reported."
              }
              status={prComplete ? "complete" : "pending"}
            />
            <StatusRow
              title="GitHub environments"
              description={
                deliveryConfigured
                  ? "Development and production environments configured."
                  : "Environment configuration is not reported."
              }
              status={deliveryConfigured ? "complete" : "pending"}
            />
            <StatusRow
              title="Development server preparation"
              description={
                devStatus === "running"
                  ? "Operation in progress."
                  : devStatus
                    ? `Latest reported status: ${displayStatus(devStatus)}.`
                    : "Waiting for preparation status."
              }
              status={statusKind(devStatus)}
            />
            <StatusRow
              title="Production server preparation"
              description={
                prodStatus === "pending"
                  ? "Waiting for preparation status."
                  : prodStatus
                    ? `Latest reported status: ${displayStatus(prodStatus)}.`
                    : "Waiting for preparation status."
              }
              status={statusKind(prodStatus)}
            />
          </div>
          <div className="my-4 rounded-[8px] bg-ownlayer-info-subtle p-[14px] text-[13px] leading-[1.35] text-ownlayer-text">
            <strong className="mb-1.5 block text-ownlayer-info">Deployment is not yet verified</strong>
            Wait for authoritative status and review delivery operations. Production promotion requires
            separate approval.
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              className={buttonClassName("primary", "h-11 w-[176px]")}
              href={`/dashboard/projects/${projectId}/delivery`}
            >
              Open delivery
            </Link>
            <Link
              className={buttonClassName("secondary", "h-11 w-[194px]")}
              href={`/dashboard/projects/${projectId}`}
            >
              Return to overview
            </Link>
          </div>
        </section>

        <aside className="grid min-w-0 content-start gap-3 rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4">
          <h2 className="mb-0 text-[18px] font-semibold leading-[1.35]">Project summary</h2>
          <p className="mb-0 text-[13px] leading-[1.35] text-ownlayer-muted">
            Configuration and server preparation are distinct from a successful deployment.
          </p>
          <dl className="m-0 grid min-w-0 gap-3 [&>div]:grid [&>div]:gap-1 [&>div]:border-t [&>div]:border-ownlayer-border [&>div]:pt-3 [&_dt]:text-[12px] [&_dt]:leading-[1.35] [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:break-words [&_dd]:text-[14px] [&_dd]:font-medium [&_dd]:leading-[1.35]">
            <div>
              <dt>Repository</dt>
              <dd>{repository?.slug ?? "Not selected"}</dd>
            </div>
            <div>
              <dt>Runtime</dt>
              <dd>{blueprint?.name ?? service?.specification.service_name ?? "Not selected"}</dd>
            </div>
            <div>
              <dt>Production</dt>
              <dd>{deliveryConfigured ? "Approval required" : "Not configured"}</dd>
            </div>
            <div>
              <dt>Delivery</dt>
              <dd>{deliveryLabel}</dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  );
}

function StatusRow({
  title,
  description,
  status,
}: {
  title: string;
  description: string;
  status: StatusKind;
}) {
  const safeKind = status;
  return (
    <article className="grid min-w-0 min-h-[73px] grid-cols-[minmax(0,1fr)_128px] items-center gap-4 border-b border-ownlayer-border py-3 last:border-0">
      <div className="grid min-w-0 gap-1">
        <h3 className="mb-0 text-[14px] font-semibold leading-[1.35]">{title}</h3>
        <p className="mb-0 text-[13px] leading-[1.35] text-ownlayer-muted">{description}</p>
      </div>
      <StatusTag status={safeKind} />
    </article>
  );
}
