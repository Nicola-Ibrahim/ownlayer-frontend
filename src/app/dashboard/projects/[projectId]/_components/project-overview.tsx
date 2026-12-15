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
        title: `${environment?.name ?? "Deployment"} · ${deployment.source_commit_sha.slice(0, 7)}`,
        summary: `${repository?.slug ?? "Connected repository"} · ${deployment.status.replaceAll("_", " ")}`,
        status: deployment.status,
        createdAt: deployment.created_at,
        href: `/dashboard/projects/${projectId}/delivery`,
      };
    }),
    ...runs.map(({ run, repositorySlug }) => {
      return {
        id: `workflow-${run.id}`,
        title: `${repositorySlug} · ${run.workflow_name}`,
        summary: `${run.branch} · ${run.commit_sha.slice(0, 7)}`,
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

      <section className={styles.environmentSection} aria-label="Project environments">
        {project?.environments.length ? (
          <div className={styles.environmentCards}>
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
                <article className={styles.environmentCard} key={environment.id}>
                  <div className={styles.environmentCardHeading}>
                    <h3>{environment.name}</h3>
                    {releaseDeployment && (
                      <StatusBadge variant="resource" status={statusVariant(releaseDeployment.status)}>
                        {releaseDeployment.status}
                      </StatusBadge>
                    )}
                  </div>
                  <p>{environment.domain ?? "Endpoint not assigned"}</p>
                  <p className="mono">
                    {activeRelease && releaseDeployment
                      ? `${activeRelease.service.specification.service_name} · ${releaseDeployment.source_commit_sha.slice(0, 7)}`
                      : activeRelease
                        ? `Active release · ${activeRelease.service.specification.service_name}`
                        : "No active release"}
                  </p>
                  <div className={styles.environmentMeta}>
                    <span>
                      {activeRelease
                        ? `Port ${activeRelease.service.specification.port} · ${activeRelease.service.specification.dockerfile}`
                        : environment.lifetime === "persistent"
                          ? "Persistent environment"
                          : "Temporary preview"}
                    </span>
                    <span>
                      {environment.customer_server_id
                        ? server
                          ? `${server.name} · ${server.status.replaceAll("_", " ")}`
                          : "Assigned customer server unavailable"
                        : "No server assigned"}
                    </span>
                  </div>
                  {activeRelease && (
                    <Link href={`/dashboard/projects/${projectId}/delivery`}>View deployment</Link>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <p className={`empty-state ${styles.empty}`}>No environments configured yet.</p>
        )}
      </section>

      <div className={styles.summaryCards}>
        <section className={`panel ${styles.summaryCard}`} aria-labelledby="overview-source-heading">
          <header>
            <h2 id="overview-source-heading">Source control</h2>
          </header>
          {repoLoading ? (
            <p role="status">Loading repositories…</p>
          ) : repoError ? (
            <p role="status">Repository summary unavailable.</p>
          ) : repos.length ? (
            <>
              <p>{repos[0].slug}</p>
              <small>
                {repos.length} connected {repos.length === 1 ? "repository" : "repositories"}
              </small>
            </>
          ) : (
            <p>No repositories connected yet.</p>
          )}
        </section>

        <section className={`panel ${styles.summaryCard}`} aria-labelledby="overview-services-heading">
          <header>
            <h2 id="overview-services-heading">Services</h2>
          </header>
          {serviceLoading ? (
            <p role="status">Loading services…</p>
          ) : serviceError ? (
            <p role="status">Service summary unavailable.</p>
          ) : services.length ? (
            <>
              <p>
                {services[0].specification.service_name} · port {services[0].specification.port}
              </p>
              <small>
                {services.length} deployable {services.length === 1 ? "service" : "services"}
              </small>
            </>
          ) : (
            <p>No deployable services configured.</p>
          )}
        </section>

        <section className={`panel ${styles.summaryCard}`} aria-labelledby="overview-infrastructure-heading">
          <header>
            <h2 id="overview-infrastructure-heading">Infrastructure</h2>
          </header>
          {serverLoading ? (
            <p role="status">Loading infrastructure…</p>
          ) : serverError ? (
            <p role="status">Infrastructure summary unavailable.</p>
          ) : (
            <>
              <p>
                {verifiedAssignedServers.size} verified VPS{" "}
                {verifiedAssignedServers.size === 1 ? "target" : "targets"}
              </p>
              <small>Customer-owned infrastructure</small>
            </>
          )}
        </section>
      </div>

      <section className={styles.delivery} aria-labelledby="overview-delivery-heading">
        <header className="panel-heading">
          <h2 id="overview-delivery-heading">Recent delivery</h2>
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
                    {external ? (
                      <a href={row.href} target="_blank" rel="noreferrer">
                        {row.title}
                      </a>
                    ) : (
                      <Link href={row.href}>{row.title}</Link>
                    )}
                    <span>{row.summary}</span>
                    <StatusBadge variant="resource" status={statusVariant(row.status)}>
                      {row.status.replaceAll("_", " ")}
                    </StatusBadge>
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
