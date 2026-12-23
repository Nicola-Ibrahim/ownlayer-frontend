"use client";

import { buttonClassName } from "@/components/ui/button";
import { useEffect, useState } from "react";
import type { Environment } from "@/lib/api/contracts";
import Link from "next/link";
import { useWorkspace } from "@/providers/workspace-provider";
import { listProjectServices } from "@/lib/api/services";
import type { ProjectService } from "@/lib/api/services";
import { listCustomerServers } from "@/lib/api/infrastructure";
import type { CustomerServer } from "@/lib/api/infrastructure";
import { StatusBadge, statusBadgeVariant } from "@/components/ui/status-badge";
import {
  environmentInstanceEventsUrl,
  getEnvironmentInstance,
  listEnvironmentInstances,
  streamEnvironmentInstance,
} from "@/lib/api/environments";
import type { EnvironmentInstance } from "@/lib/api/environments";
import { followEventStream } from "@/lib/api/events";

export function EnvironmentManager() {
  const { project } = useWorkspace();
  const [services, setServices] = useState<ProjectService[]>([]);
  const [servers, setServers] = useState<CustomerServer[]>([]);
  const projectId = project?.project_id ?? "";
  const [instanceState, setInstanceState] = useState<{
    projectId: string;
    items: EnvironmentInstance[];
    error: string;
  }>({ projectId: "", items: [], error: "" });
  const instances = instanceState.projectId === projectId ? instanceState.items : [];
  const instanceError = instanceState.projectId === projectId ? instanceState.error : "";
  const persistent =
    project?.environments.filter((environment) => environment.lifetime === "persistent") ?? [];
  const temporary = project?.environments.filter((environment) => environment.lifetime === "ephemeral") ?? [];

  useEffect(() => {
    if (!project) return;
    const controller = new AbortController();
    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      void Promise.allSettled([
        listProjectServices(project.project_id, controller.signal),
        listCustomerServers(project.organization_id, controller.signal),
        listEnvironmentInstances(project.project_id, null, controller.signal),
      ]).then(([serviceResult, serverResult, instanceResult]) => {
        if (controller.signal.aborted) return;
        if (serviceResult.status === "fulfilled") setServices(serviceResult.value);
        if (serverResult.status === "fulfilled") setServers(serverResult.value);
        setInstanceState({
          projectId: project.project_id,
          items: instanceResult.status === "fulfilled" ? instanceResult.value.items : [],
          error:
            instanceResult.status === "fulfilled"
              ? ""
              : "Preview environment status is temporarily unavailable.",
        });
      });
    });
    return () => controller.abort();
  }, [project]);

  const activeInstanceIds = instances
    .filter((instance) => !["ready", "failed", "deleted"].includes(instance.status))
    .map((instance) => instance.id)
    .sort();
  const activeInstanceKey = activeInstanceIds.join(",");
  useEffect(() => {
    if (!projectId || !activeInstanceKey) return;
    const controller = new AbortController();
    for (const instanceId of activeInstanceKey.split(",")) {
      const eventsUrl = environmentInstanceEventsUrl(projectId, instanceId);
      void followEventStream<EnvironmentInstance>({
        signal: controller.signal,
        connect: (onEvent, lastEventId, onOpen) =>
          streamEnvironmentInstance(eventsUrl, controller.signal, onEvent, lastEventId, onOpen),
        reconcile: (signal) => getEnvironmentInstance(projectId, instanceId, signal),
        parseSnapshot: (event) => {
          try {
            return JSON.parse(event.data) as EnvironmentInstance;
          } catch {
            return null;
          }
        },
        applySnapshot: (snapshot) => {
          setInstanceState((current) =>
            current.projectId !== projectId
              ? current
              : {
                  ...current,
                  items: current.items.map((instance) => (instance.id === snapshot.id ? snapshot : instance)),
                },
          );
        },
        isTerminal: (snapshot) => ["ready", "failed", "deleted"].includes(snapshot.status),
      });
    }
    return () => controller.abort();
  }, [projectId, activeInstanceKey]);

  function EnvironmentCard({ environment }: { environment: Environment }) {
    const isTemporary = environment.lifetime === "ephemeral";
    const server = servers.find((item) => item.server_id === environment.customer_server_id);
    const serverStatus = server?.status ?? "unassigned";
    const badgeStatus =
      serverStatus === "verified"
        ? "ready"
        : serverStatus === "pending_verification"
          ? "approval_required"
          : "neutral";
    return (
      <article className="flex h-[142px] min-w-0 flex-col items-start gap-2 overflow-hidden rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4">
        <h2 className="m-0 max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[17px] font-semibold">
          {environment.name === "development"
            ? "Development"
            : environment.name === "production"
              ? "Production"
              : environment.name}
        </h2>
        <p className="m-0 max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[13px] text-ownlayer-muted">
          {environment.domain || "Endpoint not assigned"}
        </p>
        <small className="text-xs leading-[18px] text-ownlayer-muted">
          {server
            ? `${isTemporary ? "Temporary" : "Persistent"} · ${server.name}`
            : environment.customer_server_id
              ? `${isTemporary ? "Temporary" : "Persistent"} · Assigned server unavailable`
              : `${isTemporary ? "Temporary" : "Persistent"} · No server assigned`}
        </small>
        <StatusBadge
          className="!mt-auto !h-8 !w-[182px] !gap-2 !px-2 !py-0 !text-xs"
          indicator={false}
          variant="resource"
          status={badgeStatus}
        >
          {serverStatus === "verified"
            ? "✓ Verified"
            : serverStatus === "pending_verification"
              ? "Verification pending"
              : "No server assigned"}
        </StatusBadge>
      </article>
    );
  }

  const activeReleases = services.flatMap((service) =>
    service.active_releases.map((release) => ({
      serviceName: service.specification.service_name,
      environmentName:
        project?.environments.find((environment) => environment.id === release.environment_id)?.name ??
        "Environment",
      release,
    })),
  );

  return (
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10 grid content-start gap-5">
      <header className="grid min-w-0 min-h-[77px] content-start gap-5">
        <h1 className="m-0 text-[29px] font-semibold leading-[35px] tracking-[-.04em] max-[740px]:text-[26px] max-[740px]:leading-[44px]">
          Environments
        </h1>
        <p className="m-0 text-sm leading-[22px]">
          Persistent application environments are separate from expiring preview resources.
        </p>
      </header>
      <section
        className="grid min-w-0 grid-cols-[repeat(auto-fill,minmax(min(100%,340px),340px))] items-start gap-4 max-[1000px]:grid-cols-2 max-[680px]:grid-cols-1"
        aria-label="Environment targets and active releases"
      >
        {persistent.length ? (
          persistent.map((environment) => <EnvironmentCard key={environment.id} environment={environment} />)
        ) : (
          <article className="flex min-h-[142px] min-w-0 flex-col items-start gap-2 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4">
            <h2 className="m-0 text-[17px] font-semibold text-ownlayer-muted">No persistent environments</h2>
            <p className="m-0 text-[13px] text-ownlayer-muted">
              Create development and production environments before delivery.
            </p>
          </article>
        )}
        {activeReleases.length ? (
          activeReleases.map(({ serviceName, environmentName, release }) => (
            <article
              className="flex h-[142px] min-w-0 flex-col items-start gap-2 overflow-hidden rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4"
              key={release.deployment_id}
            >
              <h2 className="m-0 max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[17px] font-semibold">
                {serviceName}
              </h2>
              <p className="m-0 text-[13px] leading-[19px] text-ownlayer-muted">
                Active release · {environmentName}
              </p>
              <small className="text-xs leading-[18px] text-ownlayer-muted">
                Activated {new Date(release.activated_at).toLocaleDateString()}
              </small>
              <StatusBadge
                className="!mt-auto !h-8 !w-[182px] !gap-2 !px-2 !py-0 !text-xs"
                indicator={false}
                variant="resource"
                status="ready"
              >
                ✓ Active
              </StatusBadge>
            </article>
          ))
        ) : (
          <article className="flex min-h-[142px] min-w-0 flex-col items-start gap-2 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4">
            <h2 className="m-0 text-[17px] font-semibold text-ownlayer-muted">No active release</h2>
            <p className="m-0 text-[13px] text-ownlayer-muted">
              A release appears here when a service is active in an environment.
            </p>
          </article>
        )}
      </section>
      <section
        className="grid min-w-0 min-h-[186px] content-start gap-3 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-5"
        aria-labelledby="environment-storage-heading"
      >
        <h2 className="m-0 text-[17px] font-semibold" id="environment-storage-heading">
          PostgreSQL / persistent storage
        </h2>
        <p className="m-0 text-sm leading-[22px] text-ownlayer-muted">
          Independent database volumes and credentials per environment. No automatic expiry.
        </p>
        <p className="m-0 text-sm leading-[22px] text-ownlayer-muted">
          Private network · Backup policy · Restoration procedure
        </p>
        <Link
          className={buttonClassName("primary", "h-11 w-[230px] justify-self-start")}
          href={`/dashboard/projects/${projectId}/delivery`}
        >
          Review production release
        </Link>
      </section>
      <section
        className="grid min-w-0 gap-[14px] rounded-lg border border-ownlayer-border bg-ownlayer-surface p-5"
        aria-labelledby="environment-previews-heading"
      >
        <header className="flex items-start justify-between gap-5 max-[680px]:flex-col">
          <div>
            <h2 className="m-0 text-[17px] font-semibold" id="environment-previews-heading">
              PR previews
            </h2>
            <p className="mt-1.5 text-xs text-ownlayer-muted">
              Temporary environments expire according to their configured lifetime. Persistent environments do
              not.
            </p>
          </div>
          <span className="text-[11px] text-ownlayer-muted">{temporary.length} configured</span>
        </header>
        {temporary.length ? (
          <div className="grid min-w-0 gap-2">
            {temporary.map((environment) => (
              <article
                className="grid min-w-0 grid-cols-[minmax(160px,1fr)_repeat(2,minmax(0,1fr))] items-center gap-4 border-b border-ownlayer-border py-2 text-xs last:border-0 max-[680px]:grid-cols-1 max-[680px]:gap-[5px]"
                key={environment.id}
              >
                <strong className="font-medium">{environment.name}</strong>
                <span className="text-ownlayer-muted">{environment.domain ?? "Endpoint not assigned"}</span>
                <span className="text-ownlayer-muted">
                  Up to {Math.floor((environment.maximum_lifetime_seconds ?? 86400) / 3600)} hours
                </span>
              </article>
            ))}
          </div>
        ) : (
          <p className="m-0 text-xs text-ownlayer-muted">No temporary environments configured.</p>
        )}
        {instanceError ? (
          <p className="m-0 text-xs text-ownlayer-danger" role="status">
            {instanceError}
          </p>
        ) : instances.length ? (
          <div className="grid min-w-0 gap-2" aria-label="Temporary environment instances">
            {instances.map((instance) => (
              <article
                className="grid min-w-0 grid-cols-[minmax(120px,1fr)_repeat(2,minmax(0,1fr))_minmax(120px,auto)] items-center gap-4 border-t border-ownlayer-border py-3 text-xs max-[680px]:grid-cols-1 max-[680px]:gap-1"
                key={instance.id}
              >
                <strong className="font-medium">
                  {instance.pull_request_number
                    ? `Pull request #${instance.pull_request_number}`
                    : "Preview environment"}
                </strong>
                <span className="text-ownlayer-muted">
                  {instance.source_revision
                    ? `Revision ${instance.source_revision.slice(0, 8)}`
                    : "Preparing source"}
                </span>
                <span className="text-ownlayer-muted">
                  Expires {new Date(instance.expires_at).toLocaleDateString()}
                </span>
                <StatusBadge
                  className="justify-self-start !px-2 !py-1 !text-xs"
                  indicator={false}
                  variant="resource"
                  status={statusBadgeVariant(instance.status)}
                >
                  {instance.status.replaceAll("_", " ")}
                </StatusBadge>
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
