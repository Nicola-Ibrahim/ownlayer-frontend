"use client";

import type { FormEventHandler } from "react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClassName } from "@/components/ui/button";
import type { Environment } from "@/lib/api/contracts";
import type { ProjectService } from "@/lib/api/services";
import type { CustomerServer } from "@/lib/api/infrastructure";
import type { HostingBlueprint } from "@/lib/api/hosting";
import type { SourcePreparation } from "@/lib/api/repositories";

type HostingBlueprintSelectionProps = {
  projectId: string;
  stage: string;
  blueprintSelectionStep: boolean;
  blueprints: HostingBlueprint[];
  blueprintId: string;
  setBlueprintId: (value: string) => void;
  services: ProjectService[];
  serviceId: string;
  setServiceId: (value: string) => void;
  sourcePreparationId: string;
  onSourcePreparationIdChange: (value: string) => void;
  sourcePreparation: SourcePreparation | null;
  selectedService: ProjectService | undefined;
  persistentEnvironments: Environment[];
  developmentEnvironmentId: string;
  setDevelopmentEnvironmentId: (value: string) => void;
  productionEnvironmentId: string;
  setProductionEnvironmentId: (value: string) => void;
  verifiedServers: CustomerServer[];
  developmentServerId: string;
  setDevelopmentServerId: (value: string) => void;
  productionServerId: string;
  setProductionServerId: (value: string) => void;
  developmentDomain: string;
  setDevelopmentDomain: (value: string) => void;
  productionDomain: string;
  setProductionDomain: (value: string) => void;
  busy: boolean;
  canManage: boolean;
  canSelect: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
};

export function HostingBlueprintSelection({
  projectId,
  stage,
  blueprintSelectionStep,
  blueprints,
  blueprintId,
  setBlueprintId,
  services,
  serviceId,
  setServiceId,
  sourcePreparationId,
  onSourcePreparationIdChange,
  sourcePreparation,
  selectedService,
  persistentEnvironments,
  developmentEnvironmentId,
  setDevelopmentEnvironmentId,
  productionEnvironmentId,
  setProductionEnvironmentId,
  verifiedServers,
  developmentServerId,
  setDevelopmentServerId,
  productionServerId,
  setProductionServerId,
  developmentDomain,
  setDevelopmentDomain,
  productionDomain,
  setProductionDomain,
  busy,
  canManage,
  canSelect,
  onSubmit,
}: HostingBlueprintSelectionProps) {
  const domainPattern = "([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z]{2,63}";
  const sourceReady =
    sourcePreparation?.status === "succeeded" &&
    selectedService?.source_repository_id === sourcePreparation.repository_id;
  return (
    <>
      {blueprintSelectionStep && (
        <div className="grid min-w-0 grid-cols-[minmax(0,2fr)_minmax(250px,0.98fr)] items-start gap-6 max-[760px]:grid-cols-1 max-[760px]:gap-4">
          <section
            id="hosting-step-architecture"
            className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none m-0 w-full max-w-none scroll-mt-6 p-6 max-[760px]:p-4"
            aria-labelledby="blueprint-title"
          >
            <header className="flex items-center justify-between gap-3 mb-3">
              <div>
                <h2 className="m-0" id="blueprint-title">
                  Application configuration
                </h2>
              </div>
            </header>
            {!blueprints.length && (
              <EmptyState>No hosting blueprint is available for this project.</EmptyState>
            )}
            <form
              className="mt-0 grid min-w-0 max-w-none grid-cols-2 gap-x-4 gap-y-[10px] max-[760px]:grid-cols-1 [&_label]:grid [&_label]:gap-2 [&_label]:text-xs [&>label[id=hosting-step-source]]:col-span-full [&>.field-hint]:col-span-full [&>.field-hint]:m-0 [&>.field-hint]:mt-[-4px] [&>.field-hint]:max-w-none [&>.field-hint]:text-[11px] [&>a]:col-span-full [&>div]:col-span-full"
              onSubmit={onSubmit}
            >
              <label>
                Blueprint
                <select
                  required
                  value={blueprintId}
                  aria-describedby="blueprint-description"
                  onChange={(event) => setBlueprintId(event.target.value)}
                >
                  {blueprints.map((blueprint) => (
                    <option key={`${blueprint.id}:${blueprint.version}`} value={blueprint.id}>
                      {blueprint.name} · v{blueprint.version}
                    </option>
                  ))}
                </select>
              </label>
              <label id="hosting-step-services">
                Service
                <select required value={serviceId} onChange={(event) => setServiceId(event.target.value)}>
                  <option value="">Choose a registered service</option>
                  {services.map((service) => (
                    <option key={service.service_id} value={service.service_id}>
                      {service.specification.service_name}
                    </option>
                  ))}
                </select>
              </label>
              <span id="blueprint-description" className="visually-hidden">
                {blueprints.find((item) => item.id === blueprintId)?.description ?? ""}
              </span>
              <label className="col-span-full" id="hosting-step-source">
                Completed source preparation ID
                <input
                  required
                  value={sourcePreparationId}
                  onChange={(event) => {
                    onSourcePreparationIdChange(event.target.value);
                  }}
                  placeholder="Inspect source from the repository page first"
                />
              </label>
              {sourcePreparationId && (
                <p role={sourceReady ? "status" : "note"} className="field-hint">
                  {!sourcePreparation
                    ? "Checking source preparation…"
                    : sourcePreparation.status !== "succeeded"
                      ? `Source inspection is ${sourcePreparation.status}.`
                      : selectedService &&
                          selectedService.source_repository_id !== sourcePreparation.repository_id
                        ? "This inspected repository does not match the selected service."
                        : `Source revision ${sourcePreparation.inspection?.commit_sha.slice(0, 12) ?? "verified"} is ready.`}
                </p>
              )}
              <label id="hosting-step-infrastructure">
                Development environment
                <select
                  required
                  value={developmentEnvironmentId}
                  onChange={(event) => setDevelopmentEnvironmentId(event.target.value)}
                >
                  <option value="">Choose development</option>
                  {persistentEnvironments
                    .filter((environment) => environment.name === "development")
                    .map((environment) => (
                      <option key={environment.id} value={environment.id}>
                        {environment.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Production environment
                <select
                  required
                  value={productionEnvironmentId}
                  onChange={(event) => setProductionEnvironmentId(event.target.value)}
                >
                  <option value="">Choose production</option>
                  {persistentEnvironments
                    .filter((environment) => environment.name === "production")
                    .map((environment) => (
                      <option key={environment.id} value={environment.id}>
                        {environment.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Development server
                <select
                  required
                  value={developmentServerId}
                  onChange={(event) => setDevelopmentServerId(event.target.value)}
                >
                  <option value="">Choose verified server</option>
                  {verifiedServers.map((server) => (
                    <option key={server.server_id} value={server.server_id}>
                      {server.name} · {server.hostname}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Production server
                <select
                  required
                  value={productionServerId}
                  onChange={(event) => setProductionServerId(event.target.value)}
                >
                  <option value="">Choose a different verified server</option>
                  {verifiedServers
                    .filter((server) => server.server_id !== developmentServerId)
                    .map((server) => (
                      <option key={server.server_id} value={server.server_id}>
                        {server.name} · {server.hostname}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Development domain
                <input
                  required
                  pattern={domainPattern}
                  value={developmentDomain}
                  onChange={(event) => setDevelopmentDomain(event.target.value)}
                  placeholder="dev.example.com"
                />
              </label>
              <label>
                Production domain
                <input
                  required
                  pattern={domainPattern}
                  value={productionDomain}
                  onChange={(event) => setProductionDomain(event.target.value)}
                  placeholder="app.example.com"
                />
              </label>
              <p className="field-hint">Domains must be distinct public DNS names.</p>
              <div className="col-span-full mt-0.5 flex flex-wrap items-center gap-2">
                <button className={buttonClassName("primary")} disabled={busy || !canManage || !canSelect}>
                  {busy ? "Saving…" : stage === "draft" ? "Select blueprint" : "Update blueprint selection"}
                </button>
                <Link
                  className={buttonClassName("secondary")}
                  href={`/dashboard/projects/${projectId}/infrastructure`}
                >
                  Register server
                </Link>
              </div>
            </form>
          </section>
          <aside className="grid min-w-0 gap-3">
            <section className="m-0 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-6 max-[760px]:p-4 [&>h2]:mb-3 [&>h2]:mt-0 [&>h2]:text-[17px] [&>ul]:m-0 [&>ul]:grid [&>ul]:list-none [&>ul]:p-0 [&>ul>li]:flex [&>ul>li]:items-start [&>ul>li]:gap-[10px] [&>ul>li]:border-t [&>ul>li]:border-ownlayer-border [&>ul>li]:py-[10px] [&>ul>li>div]:grid [&>ul>li>div]:gap-1 [&>ul>li>div>strong]:text-xs [&>ul>li>div>strong]:font-semibold [&>ul>li>div>small]:text-[11px] [&>ul>li>div>small]:text-ownlayer-muted">
              <h2>Prerequisites</h2>
              <ul>
                <li>
                  <span className="grid min-w-0 size-6 shrink-0 place-items-center rounded-md bg-ownlayer-brand-subtle text-[13px] font-semibold text-ownlayer-brand">
                    {sourceReady ? "✓" : "•"}
                  </span>
                  <div>
                    <strong>Source inspection</strong>
                    <small>{sourceReady ? "Verified revision" : "Required"}</small>
                  </div>
                </li>
                <li>
                  <span className="grid min-w-0 size-6 shrink-0 place-items-center rounded-md bg-ownlayer-brand-subtle text-[13px] font-semibold text-ownlayer-brand">
                    {serviceId ? "✓" : "•"}
                  </span>
                  <div>
                    <strong>Service</strong>
                    <small>{selectedService?.specification.service_name ?? "Choose a service"}</small>
                  </div>
                </li>
                <li>
                  <span className="grid min-w-0 size-6 shrink-0 place-items-center rounded-md bg-ownlayer-brand-subtle text-[13px] font-semibold text-ownlayer-brand">
                    {developmentEnvironmentId && productionEnvironmentId ? "✓" : "•"}
                  </span>
                  <div>
                    <strong>Environments</strong>
                    <small>
                      {developmentEnvironmentId && productionEnvironmentId
                        ? "Development · Production"
                        : "Persistent environments required"}
                    </small>
                  </div>
                </li>
                <li>
                  <span className="grid min-w-0 size-6 shrink-0 place-items-center rounded-md bg-ownlayer-brand-subtle text-[13px] font-semibold text-ownlayer-brand">
                    {verifiedServers.length >= 2 ? "✓" : "•"}
                  </span>
                  <div>
                    <strong>Servers</strong>
                    <small>{verifiedServers.length} of 2 verified targets</small>
                  </div>
                </li>
              </ul>
            </section>
            <section className="grid min-w-0 gap-1.5 rounded-lg bg-ownlayer-success-subtle p-4 text-xs text-ownlayer-text">
              <strong className="text-ownlayer-success">Your infrastructure</strong>
              <p className="m-0 leading-[18px]">
                No purchase is required. The selected servers remain yours.
              </p>
            </section>
          </aside>
        </div>
      )}
    </>
  );
}
