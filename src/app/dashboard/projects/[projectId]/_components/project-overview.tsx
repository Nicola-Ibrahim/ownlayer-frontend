"use client";

import { buttonClassName } from "@/components/ui/button";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ManagedDeployment, ProjectRepository, WorkflowRun } from "@/lib/api/contracts";
import { listManagedDeployments, listWorkflowRuns } from "@/lib/api/delivery";
import { listCustomerServers } from "@/lib/api/infrastructure";
import type { CustomerServer } from "@/lib/api/infrastructure";
import { getProjectOnboarding, listRepositories } from "@/lib/api/repositories";
import type { ProjectOnboarding } from "@/lib/api/repositories";
import { listProjectServices } from "@/lib/api/services";
import type { ProjectService } from "@/lib/api/services";
import { useWorkspace } from "@/providers/workspace-provider";
import { ProjectEnvironmentList } from "./project-environment-list";
import { ProjectDeliveryActivity } from "./project-delivery-activity";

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
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10 grid gap-5">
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
          className={buttonClassName("primary", "w-[208px] max-[740px]:!w-full max-[740px]:!min-h-11")}
          href={`/dashboard/projects/${projectId}/delivery`}
        >
          Manage deployment
        </Link>
      </header>

      <section
        className="grid min-w-0 grid-cols-4 gap-4 max-[1050px]:grid-cols-2 max-[740px]:gap-[10px]"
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

      <div className="mt-2 grid min-w-0 grid-cols-[minmax(0,1.586fr)_minmax(230px,1fr)] items-start gap-5 max-[1050px]:grid-cols-[minmax(0,1.2fr)_minmax(220px,.8fr)] max-[740px]:grid-cols-1 max-[740px]:gap-4">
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
          <ProjectEnvironmentList
            projectId={projectId}
            environments={project?.environments ?? []}
            services={services}
            servers={servers}
            deployments={managedDeployments}
          />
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

      <ProjectDeliveryActivity
        projectId={projectId}
        rows={deliveryRows}
        loading={repoLoading || runLoading}
        error={deploymentError || runError}
      />
    </div>
  );
}
