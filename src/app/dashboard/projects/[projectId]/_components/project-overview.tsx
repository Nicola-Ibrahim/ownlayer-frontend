"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/ui/status-badge";
import type { ManagedDeployment, ProjectRepository, WorkflowRun } from "@/lib/api/contracts";
import { listManagedDeployments, listWorkflowRuns } from "@/lib/api/delivery";
import { listCustomerServers } from "@/lib/api/infrastructure";
import type { CustomerServer } from "@/lib/api/infrastructure";
import { getProjectOnboarding, listRepositories } from "@/lib/api/repositories";
import type { ProjectOnboarding } from "@/lib/api/repositories";
import { listProjectServices } from "@/lib/api/services";
import type { ProjectService } from "@/lib/api/services";
import { useWorkspace } from "@/providers/workspace-provider";

function statusVariant(status: string) {
  const normalized = status.toLowerCase();
  if (["ready", "succeeded", "success", "successful"].includes(normalized)) return "succeeded";
  if (["failed", "failure", "error"].includes(normalized)) return "failed";
  if (["deploying", "verifying", "running", "in_progress", "requested"].includes(normalized))
    return "running";
  if (["approval_required", "awaiting_approval"].includes(normalized)) return "approval_required";
  return "pending";
}

type RecentWorkflowRun = { run: WorkflowRun; repositorySlug: string };

export function ProjectOverview() {
  const { project, organizations } = useWorkspace();
  const organization = organizations.find(
    (candidate) => candidate.organization_id === project?.organization_id,
  );
  const [repos, setRepos] = useState<ProjectRepository[]>([]);
  const [runs, setRuns] = useState<RecentWorkflowRun[]>([]);
  const [services, setServices] = useState<ProjectService[]>([]);
  const [servers, setServers] = useState<CustomerServer[]>([]);
  const [managedDeployments, setManagedDeployments] = useState<ManagedDeployment[]>([]);
  const [onboarding, setOnboarding] = useState<ProjectOnboarding | null>(null);
  const [repoError, setRepoError] = useState("");
  const [runError, setRunError] = useState("");
  const [deploymentError, setDeploymentError] = useState("");
  const [serviceError, setServiceError] = useState("");
  const [serverError, setServerError] = useState("");
  const [repoLoading, setRepoLoading] = useState(true);
  const [runLoading, setRunLoading] = useState(true);
  const [serviceLoading, setServiceLoading] = useState(true);
  const [serverLoading, setServerLoading] = useState(true);

  const projectId = project?.project_id ?? "";

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    const controller = new AbortController();
    const { signal } = controller;

    queueMicrotask(() => {
      if (!active) return;
      setRepoLoading(true);
      setRunLoading(true);
      setServiceLoading(true);
      setServerLoading(true);
      setRepoError("");
      setRunError("");
      setDeploymentError("");
      setServiceError("");
      setServerError("");
    });

    void listRepositories(projectId, signal)
      .then(async (data) => {
        if (!active) return;
        setRepos(data);
        const [workflowResults, deploymentResults] = await Promise.all([
          Promise.allSettled(
            data
              .slice(0, 3)
              .map((repo) =>
                listWorkflowRuns(projectId, repo.id, signal).then((items) =>
                  items.map((run) => ({ run, repositorySlug: repo.slug })),
                ),
              ),
          ),
          Promise.allSettled(data.map((repo) => listManagedDeployments(projectId, repo.id, signal))),
        ]);
        if (!active) return;
        const visibleRuns = workflowResults.flatMap((result) =>
          result.status === "fulfilled" ? result.value : [],
        );
        visibleRuns.sort((left, right) => Date.parse(right.run.created_at) - Date.parse(left.run.created_at));
        setRuns(visibleRuns.slice(0, 5));
        if (workflowResults.some((result) => result.status === "rejected"))
          setRunError("Some recent provider runs could not be loaded.");

        const visibleDeployments = deploymentResults.flatMap((result) =>
          result.status === "fulfilled" ? result.value : [],
        );
        visibleDeployments.sort((left, right) => Date.parse(right.created_at) - Date.parse(left.created_at));
        setManagedDeployments(visibleDeployments.slice(0, 5));
        if (deploymentResults.some((result) => result.status === "rejected"))
          setDeploymentError("Some managed deployment records could not be loaded.");
      })
      .catch((cause) => {
        if (active) setRepoError(cause instanceof Error ? cause.message : "Repositories are unavailable.");
      })
      .finally(() => {
        if (active) {
          setRepoLoading(false);
          setRunLoading(false);
        }
      });

    void Promise.allSettled([
      listProjectServices(projectId, signal),
      project?.organization_id ? listCustomerServers(project.organization_id, signal) : Promise.resolve([]),
      getProjectOnboarding(projectId, signal),
    ]).then(([serviceResult, serverResult, onboardingResult]) => {
      if (!active) return;
      if (serviceResult.status === "fulfilled") setServices(serviceResult.value);
      else setServiceError("Service configuration is unavailable.");
      if (serverResult.status === "fulfilled") setServers(serverResult.value);
      else setServerError("Customer infrastructure status is unavailable.");
      if (onboardingResult.status === "fulfilled") setOnboarding(onboardingResult.value);
      setServiceLoading(false);
      setServerLoading(false);
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [projectId, project?.organization_id]);

  const deliveryRows = [
    ...managedDeployments.map((deployment) => {
      const environment = project?.environments.find((item) => item.id === deployment.environment_id);
      const repository = repos.find((item) => item.id === deployment.repository_id);
      return {
        id: `deployment-${deployment.id}`,
        title: `${environment?.name ?? "Deployment"} · deployment`,
        summary: repository?.slug ?? "Connected repository",
        commit: deployment.source_commit_sha.slice(0, 7),
        status: deployment.status,
        createdAt: deployment.created_at,
        href: `/dashboard/projects/${projectId}/delivery`,
      };
    }),
    ...runs.map(({ run, repositorySlug }) => {
      return {
        id: `workflow-${run.id}`,
        title: run.workflow_name,
        summary: `${run.branch} · ${repos.find((item) => item.slug === repositorySlug)?.provider === "github" ? "GitHub Actions" : repositorySlug}`,
        commit: run.commit_sha.slice(0, 7),
        status: run.conclusion ?? run.status,
        createdAt: run.created_at,
        href: `/dashboard/projects/${projectId}/delivery`,
      };
    }),
    ...(onboarding?.configuration_pull_request_number && onboarding.configuration_pull_request_url
      ? [
          {
            id: `configuration-pr-${onboarding.configuration_pull_request_number}`,
            title: `Configuration PR #${onboarding.configuration_pull_request_number}`,
            summary: onboarding.configuration_branch ?? "Hosting configuration",
            commit: "",
            status: onboarding.stage,
            createdAt: null,
            href: onboarding.configuration_pull_request_url,
          },
        ]
      : []),
  ].sort((left, right) => {
    if (!left.createdAt) return -1;
    if (!right.createdAt) return 1;
    return Date.parse(right.createdAt) - Date.parse(left.createdAt);
  });

  const verifiedAssignedServers = new Set(
    project?.environments
      .map((environment) => environment.customer_server_id)
      .filter(
        (serverId): serverId is string =>
          Boolean(serverId) &&
          servers.some((server) => server.server_id === serverId && server.status === "verified"),
      ),
  );
  const firstAssignedVerifiedServer = servers.find((server) => verifiedAssignedServers.has(server.server_id));

  return (
    <div className="content-wrap grid gap-5">
      <header className="flex min-h-[75px] items-start justify-between gap-4 max-[740px]:grid max-[740px]:gap-[10px]">
        <div>
          <h1 className="mb-[5px] text-ownlayer-text text-[29px] font-semibold leading-[35px] tracking-[-.04em] max-[740px]:mb-0 max-[740px]:text-[26px] max-[740px]:leading-[44px]">
            {project?.name}
          </h1>
          <p className="max-w-[850px] text-[13px]">
            Customer-owned infrastructure{organization ? ` · ${organization.name}` : ""}
          </p>
        </div>
        <Link
          className="primary-button w-[208px] max-[740px]:!w-full max-[740px]:!min-h-11"
          href={`/dashboard/projects/${projectId}/delivery`}
        >
          Manage deployment
        </Link>
      </header>

      <section
        className="grid grid-cols-4 gap-4 max-[1050px]:grid-cols-2 max-[740px]:gap-[10px]"
        aria-label="Project summary"
      >
        <article className="grid min-h-[124px] min-w-0 content-start gap-[6px] rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4">
          <span className="flex items-center gap-2 text-xs text-ownlayer-muted">
            <span className="nav-icon icon-source" aria-hidden="true" />
            Repositories
          </span>
          <strong className="text-[29px] leading-10">{repoLoading ? "—" : repos.length}</strong>
          <small className="text-[11px] text-ownlayer-muted">
            {repos.length === 1 ? "Connected repository" : "Connected repositories"}
          </small>
        </article>
        <article className="grid min-h-[124px] min-w-0 content-start gap-[6px] rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4">
          <span className="flex items-center gap-2 text-xs text-ownlayer-muted">
            <span className="nav-icon icon-services" aria-hidden="true" />
            Services
          </span>
          <strong className="text-[29px] leading-10">{serviceLoading ? "—" : services.length}</strong>
          <small className="text-[11px] text-ownlayer-muted">
            {serviceError
              ? "Service data unavailable"
              : services.length === 1
                ? "Deployable service"
                : "Deployable services"}
          </small>
        </article>
        <article className="grid min-h-[124px] min-w-0 content-start gap-[6px] rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4">
          <span className="flex items-center gap-2 text-xs text-ownlayer-muted">
            <span className="nav-icon icon-environments" aria-hidden="true" />
            Environments
          </span>
          <strong className="text-[29px] leading-10">{project?.environments.length ?? 0}</strong>
          <small className="text-[11px] text-ownlayer-muted">
            {project?.environments.filter((environment) => environment.lifetime === "persistent").length ?? 0}{" "}
            persistent ·{" "}
            {project?.environments.filter((environment) => environment.lifetime === "ephemeral").length ?? 0}{" "}
            preview
          </small>
        </article>
        <article className="grid min-h-[124px] min-w-0 content-start gap-[6px] rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4">
          <span className="flex items-center gap-2 text-xs text-ownlayer-muted">
            <span className="nav-icon icon-hosting" aria-hidden="true" />
            Verified VPS
          </span>
          <strong className="text-[29px] leading-10">
            {serverLoading ? "—" : verifiedAssignedServers.size}
          </strong>
          <small className="text-[11px] text-ownlayer-muted">Assigned customer server</small>
        </article>
      </section>

      <div className="mt-2 grid grid-cols-[minmax(0,1.586fr)_minmax(230px,1fr)] items-start gap-5 max-[1050px]:grid-cols-[minmax(0,1.2fr)_minmax(220px,.8fr)] max-[740px]:grid-cols-1 max-[740px]:gap-4">
        <section className="min-w-0" aria-label="Project environments">
          <header className="mb-[22px] flex items-center justify-between gap-3 max-[740px]:mb-[10px]">
            <h2 className="m-0 text-sm font-semibold">Environments</h2>
            <Link
              className="text-[11px] text-ownlayer-brand"
              href={`/dashboard/projects/${projectId}/environments`}
            >
              Manage environments <span aria-hidden="true">›</span>
            </Link>
          </header>
          {project?.environments.length ? (
            <div className="overflow-hidden rounded-lg border border-ownlayer-border bg-ownlayer-surface">
              {project.environments.map((environment) => {
                const server = servers.find((item) => item.server_id === environment.customer_server_id);
                const activeRelease = services.flatMap((service) =>
                  service.active_releases
                    .filter((release) => release.environment_id === environment.id)
                    .map((release) => ({ service, release })),
                )[0];
                const releaseDeployment = activeRelease
                  ? managedDeployments.find((item) => item.id === activeRelease.release.deployment_id)
                  : undefined;
                return (
                  <article
                    className="grid min-h-[86px] grid-cols-[34px_minmax(0,1.15fr)_minmax(0,1.1fr)_auto] items-center gap-[14px] border-b border-ownlayer-border px-4 py-3 last:border-b-0 max-[740px]:min-h-0 max-[740px]:grid-cols-1 max-[740px]:items-start max-[740px]:gap-3 max-[740px]:px-4 max-[740px]:py-4"
                    key={environment.id}
                  >
                    <span
                      className="grid h-[34px] w-[34px] flex-none place-items-center rounded-md bg-ownlayer-surface-raised text-ownlayer-muted max-[740px]:h-[18px] max-[740px]:w-full max-[740px]:rounded-lg max-[740px]:bg-ownlayer-surface-hover"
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
                        status={releaseDeployment ? statusVariant(releaseDeployment.status) : "pending"}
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
          ) : (
            <p className="empty-state m-0 p-4">No environments configured yet.</p>
          )}
        </section>

        <aside className="grid min-w-0 content-start gap-2" aria-labelledby="overview-configuration-heading">
          <h2 className="mb-3 text-sm font-semibold" id="overview-configuration-heading">
            Configuration
          </h2>
          <Link
            className="grid min-h-[118px] min-w-0 content-start gap-2 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-3 text-ownlayer-text transition-colors hover:bg-ownlayer-surface-hover"
            href={`/dashboard/projects/${projectId}/integrations`}
          >
            <span className="flex justify-between text-[11px] text-ownlayer-muted">
              <span className="flex min-w-0 items-center gap-2">
                <span className="nav-icon icon-source-card" aria-hidden="true" />
                Source control
              </span>
              <span className="text-ownlayer-brand" aria-hidden="true">
                ›
              </span>
            </span>
            <strong className="overflow-hidden text-ellipsis whitespace-nowrap text-xs font-medium">
              {repoLoading ? "Loading repositories…" : (repos[0]?.slug ?? "Connect a repository")}
            </strong>
            <small className="overflow-hidden text-ellipsis whitespace-nowrap text-[10px] text-ownlayer-muted">
              {repoError
                ? "Repository details unavailable"
                : repos[0]
                  ? `GitHub · ${repos[0].default_branch ?? "connected"} · connected`
                  : "No repository connected"}
            </small>
          </Link>
          <Link
            className="grid min-h-[118px] min-w-0 content-start gap-2 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-3 text-ownlayer-text transition-colors hover:bg-ownlayer-surface-hover"
            href={`/dashboard/projects/${projectId}/infrastructure`}
          >
            <span className="flex justify-between text-[11px] text-ownlayer-muted">
              <span className="flex min-w-0 items-center gap-2">
                <span className="nav-icon icon-hosting-card" aria-hidden="true" />
                Hosting &amp; infrastructure
              </span>
              <span className="text-ownlayer-brand" aria-hidden="true">
                ›
              </span>
            </span>
            <strong className="overflow-hidden text-ellipsis whitespace-nowrap text-xs font-medium">
              {serverLoading
                ? "Checking customer servers…"
                : (firstAssignedVerifiedServer?.name ?? "Customer VPS")}
            </strong>
            <small className="overflow-hidden text-ellipsis whitespace-nowrap text-[10px] text-ownlayer-muted">
              {serverError
                ? "Infrastructure status unavailable"
                : verifiedAssignedServers.size
                  ? "Verified · delivery configured"
                  : "No verified server assigned"}
            </small>
          </Link>
        </aside>
      </div>

      <section className="mt-6 min-w-0" aria-labelledby="overview-delivery-heading">
        <header className="mb-[10px] flex min-h-[34px] items-center justify-between">
          <h2 className="text-sm" id="overview-delivery-heading">
            Recent delivery
          </h2>
          <Link
            className="text-[11px] text-ownlayer-brand"
            href={`/dashboard/projects/${projectId}/delivery`}
          >
            View delivery ›
          </Link>
        </header>
        <div className="panel h-[122px] p-0">
          {deploymentError || runError ? (
            <p role="status">{deploymentError || runError}</p>
          ) : repoLoading || runLoading ? (
            <p role="status">Loading delivery history…</p>
          ) : deliveryRows.length ? (
            <ul className="m-0 grid list-none gap-0 p-0">
              {deliveryRows.slice(0, 2).map((row) => {
                const external = row.href.startsWith("https://");
                return (
                  <li
                    className="grid min-h-[60px] grid-cols-[19px_minmax(0,320px)_minmax(100px,1fr)_96px_18px] items-center gap-[14px] border-b border-ownlayer-border px-4 py-[6px] last:border-b-0 max-[740px]:flex max-[740px]:flex-col max-[740px]:items-start max-[740px]:gap-3 max-[740px]:px-4 max-[740px]:py-3"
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
                          href={row.href}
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
                      status={statusVariant(row.status)}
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
            <p className="empty-state m-0 p-4">No delivery activity has been recorded yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}
