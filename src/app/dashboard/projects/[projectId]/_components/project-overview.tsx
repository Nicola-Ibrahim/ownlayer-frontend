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
import styles from "./project-overview.module.css";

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
  const { project } = useWorkspace();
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

  return (
    <div className={`content-wrap ${styles.overview}`}>
      <header className={`page-heading ${styles.pageHeading}`}>
        <div>
          <h1>{project?.name}</h1>
          <p>Customer-owned infrastructure</p>
        </div>
        <Link className="primary-button" href={`/dashboard/projects/${projectId}/delivery`}>
          Manage deployment
        </Link>
      </header>

      <section className={styles.metrics} aria-label="Project summary">
        <article className={styles.metric}>
          <span className={styles.metricHeading}>
            <span className="nav-icon icon-source" aria-hidden="true" />
            Repositories
          </span>
          <strong>{repoLoading ? "—" : repos.length}</strong>
          <small>{repos.length === 1 ? "Connected repository" : "Connected repositories"}</small>
        </article>
        <article className={styles.metric}>
          <span className={styles.metricHeading}>
            <span className="nav-icon icon-services" aria-hidden="true" />
            Services
          </span>
          <strong>{serviceLoading ? "—" : services.length}</strong>
          <small>
            {serviceError
              ? "Service data unavailable"
              : services.length === 1
                ? "Deployable service"
                : "Deployable services"}
          </small>
        </article>
        <article className={styles.metric}>
          <span className={styles.metricHeading}>
            <span className="nav-icon icon-environments" aria-hidden="true" />
            Environments
          </span>
          <strong>{project?.environments.length ?? 0}</strong>
          <small>
            {project?.environments.filter((environment) => environment.lifetime === "persistent").length ?? 0}{" "}
            persistent ·{" "}
            {project?.environments.filter((environment) => environment.lifetime === "ephemeral").length ?? 0}{" "}
            preview
          </small>
        </article>
        <article className={styles.metric}>
          <span className={styles.metricHeading}>
            <span className="nav-icon icon-hosting" aria-hidden="true" />
            Verified VPS
          </span>
          <strong>{serverLoading ? "—" : verifiedAssignedServers.size}</strong>
          <small>Assigned customer server</small>
        </article>
      </section>

      <div className={styles.workspaceGrid}>
        <section className={styles.environmentSection} aria-label="Project environments">
          <header className={styles.sectionHeading}>
            <h2>Environments</h2>
            <Link href={`/dashboard/projects/${projectId}/environments`}>
              Manage environments <span aria-hidden="true">›</span>
            </Link>
          </header>
          {project?.environments.length ? (
            <div className={styles.environmentRows}>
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
                  <article className={styles.environmentRow} key={environment.id}>
                    <span className={styles.environmentIcon} aria-hidden="true">
                      <span className="nav-icon icon-environment" />
                    </span>
                    <div className={styles.environmentIdentity}>
                      <h3>{environment.name}</h3>
                      <p className="mono">{environment.domain ?? "Endpoint not assigned"}</p>
                      <small>
                        {environment.customer_server_id && server
                          ? `${server.name} · ${server.status.replaceAll("_", " ")}`
                          : "No server assigned"}
                      </small>
                    </div>
                    <div className={styles.environmentRelease}>
                      {activeRelease ? (
                        <Link
                          className={styles.releaseLink}
                          href={`/dashboard/projects/${projectId}/delivery`}
                        >
                          {releaseDeployment
                            ? `${activeRelease.service.specification.service_name} · ${releaseDeployment.source_commit_sha.slice(0, 7)}`
                            : `Active release · ${activeRelease.service.specification.service_name}`}
                        </Link>
                      ) : (
                        <strong>No active release</strong>
                      )}
                      <small>
                        {environment.lifetime === "persistent" ? "Persistent" : "Temporary preview"}
                      </small>
                    </div>
                    <div className={styles.environmentState}>
                      <StatusBadge
                        variant="resource"
                        status={releaseDeployment ? statusVariant(releaseDeployment.status) : "pending"}
                      >
                        {releaseDeployment ? releaseDeployment.status.replaceAll("_", " ") : "No release"}
                      </StatusBadge>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className={`empty-state ${styles.empty}`}>No environments configured yet.</p>
          )}
        </section>

        <aside className={styles.configuration} aria-labelledby="overview-configuration-heading">
          <h2 id="overview-configuration-heading">Configuration</h2>
          <Link className={styles.configurationCard} href={`/dashboard/projects/${projectId}/integrations`}>
            <span>
              <span className={styles.configurationLabel}>
                <span className="nav-icon icon-source-card" aria-hidden="true" />
                Source control
              </span>
              <span aria-hidden="true">›</span>
            </span>
            <strong>
              {repoLoading ? "Loading repositories…" : (repos[0]?.slug ?? "Connect a repository")}
            </strong>
            <small>
              {repoError
                ? "Repository details unavailable"
                : repos[0]
                  ? `GitHub · ${repos[0].default_branch ?? "connected"} · connected`
                  : "No repository connected"}
            </small>
          </Link>
          <Link className={styles.configurationCard} href={`/dashboard/projects/${projectId}/infrastructure`}>
            <span>
              <span className={styles.configurationLabel}>
                <span className="nav-icon icon-hosting-card" aria-hidden="true" />
                Hosting &amp; infrastructure
              </span>
              <span aria-hidden="true">›</span>
            </span>
            <strong>
              {serverLoading
                ? "Checking customer servers…"
                : (servers.find((server) => server.status === "verified")?.name ?? "Customer VPS")}
            </strong>
            <small>
              {serverError
                ? "Infrastructure status unavailable"
                : verifiedAssignedServers.size
                  ? "Verified · delivery configured"
                  : "No verified server assigned"}
            </small>
          </Link>
        </aside>
      </div>

      <section className={styles.delivery} aria-labelledby="overview-delivery-heading">
        <header className="panel-heading">
          <h2 id="overview-delivery-heading">Recent delivery</h2>
          <Link href={`/dashboard/projects/${projectId}/delivery`}>View delivery ›</Link>
        </header>
        <div className={`panel ${styles.deliveryPanel}`}>
          {deploymentError || runError ? (
            <p role="status">{deploymentError || runError}</p>
          ) : repoLoading || runLoading ? (
            <p role="status">Loading delivery history…</p>
          ) : deliveryRows.length ? (
            <ul className={styles.deliveryRows}>
              {deliveryRows.slice(0, 5).map((row) => {
                const external = row.href.startsWith("https://");
                return (
                  <li className={styles.deliveryRow} key={row.id}>
                    <span className="nav-icon icon-delivery-card" aria-hidden="true" />
                    <div className={styles.deliveryRecord}>
                      {external ? (
                        <a href={row.href} target="_blank" rel="noreferrer">
                          {row.title}
                        </a>
                      ) : (
                        <Link href={row.href}>{row.title}</Link>
                      )}
                      <small>{row.summary}</small>
                    </div>
                    <code className={styles.deliveryCommit}>{row.commit}</code>
                    <StatusBadge variant="resource" status={statusVariant(row.status)}>
                      {row.status.replaceAll("_", " ")}
                    </StatusBadge>
                    <span className={styles.deliveryArrow} aria-hidden="true">
                      ›
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={`empty-state ${styles.empty}`}>No delivery activity has been recorded yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}
