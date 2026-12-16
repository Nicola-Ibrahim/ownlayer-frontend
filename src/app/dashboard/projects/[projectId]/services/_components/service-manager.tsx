"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createProjectService, listProjectServices } from "@/lib/api/services";
import type { DeploymentSpecification, ProjectService } from "@/lib/api/services";
import { listRepositories } from "@/lib/api/repositories";
import type { ProjectRepository } from "@/lib/api/contracts";
import { useWorkspace } from "@/providers/workspace-provider";
import { StatusBadge } from "@/components/ui/status-badge";
import styles from "./service-manager.module.css";

const cpuOptions = [250, 500, 1000, 2000];
const memoryOptions = [256, 512, 1024, 2048];

export function ServiceManager() {
  const { project, principal } = useWorkspace();
  const projectId = project?.project_id ?? "";
  const [services, setServices] = useState<ProjectService[]>([]);
  const [repositories, setRepositories] = useState<ProjectRepository[]>([]);
  const [repositoryId, setRepositoryId] = useState("");
  const [serviceName, setServiceName] = useState("");
  const [dockerfile, setDockerfile] = useState("Dockerfile");
  const [buildContext, setBuildContext] = useState(".");
  const [port, setPort] = useState("8000");
  const [healthPath, setHealthPath] = useState("/health");
  const [cpu, setCpu] = useState("500");
  const [memory, setMemory] = useState("512");
  const [postgresVersion, setPostgresVersion] = useState("");
  const [previewLifetime, setPreviewLifetime] = useState("0");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!projectId) return;
      setLoading(true);
      setError("");
      const [serviceResult, repositoryResult] = await Promise.allSettled([
        listProjectServices(projectId, signal),
        listRepositories(projectId, signal),
      ]);
      if (signal?.aborted) return;
      if (serviceResult.status === "fulfilled") setServices(serviceResult.value);
      else
        setError(
          serviceResult.reason instanceof Error ? serviceResult.reason.message : "Unable to load services",
        );
      if (repositoryResult.status === "fulfilled") {
        const connected = repositoryResult.value.filter((repository) => repository.connected);
        setRepositories(connected);
        setRepositoryId((current) => current || connected[0]?.id || "");
        setServiceName((current) => {
          if (current || !connected[0]) return current;
          return (
            connected[0].slug
              .split("/")
              .pop()
              ?.toLowerCase()
              .replace(/[^a-z0-9-]/g, "-")
              .replace(/^-+|-+$/g, "") ?? ""
          );
        });
      } else if (serviceResult.status === "fulfilled") {
        setError(
          repositoryResult.reason instanceof Error
            ? repositoryResult.reason.message
            : "Unable to load repositories",
        );
      }
      setLoading(false);
    },
    [projectId],
  );

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  const selectedRepository = repositories.find((repository) => repository.id === repositoryId);
  const canConfigure = useMemo(() => {
    const isAdmin = principal?.memberships.some(
      (membership) => membership.project_id === projectId && membership.role === "admin",
    );
    return isAdmin || selectedRepository?.capabilities?.role === "editor";
  }, [principal?.memberships, projectId, selectedRepository]);

  async function createService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectId || !repositoryId || !canConfigure) return;
    if (!reviewing) {
      setReviewing(true);
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    const specification: DeploymentSpecification = {
      service_name: serviceName.trim(),
      dockerfile: dockerfile.trim(),
      build_context: buildContext.trim(),
      port: Number(port),
      health_check: { path: healthPath.trim(), timeout_seconds: 5 },
      resources: { cpu_millis: Number(cpu), memory_bytes: Number(memory) * 1024 * 1024 },
      dependencies: postgresVersion ? [{ kind: "postgres", version: postgresVersion }] : [],
      environment: [],
      preview_enabled: Number(previewLifetime) > 0,
      preview_lifetime_hours: Number(previewLifetime) > 0 ? Number(previewLifetime) : null,
      target_id: null,
    };
    try {
      const created = await createProjectService(projectId, repositoryId, specification);
      setServices((current) => [
        ...current.filter((item) => item.service_id !== created.service_id),
        created,
      ]);
      setServiceName("");
      setReviewing(false);
      setNotice("Service configuration saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save service configuration");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`content-wrap ${styles.page}`}>
      <header className={`page-heading ${styles.pageHeading}`}>
        <div>
          <h1>Services</h1>
          <p>Manage independently deployable components of {project?.name ?? "this project"}.</p>
        </div>
      </header>
      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="alert success" role="status">
          {notice}
        </p>
      )}
      <section className={styles.summaryGrid} aria-label="Service overview">
        {loading ? (
          <article className={styles.summaryCard} role="status">
            Loading services…
          </article>
        ) : services.length ? (
          services.map((service) => {
            const source = repositories.find((item) => item.id === service.source_repository_id);
            const activeEnvironments = service.active_releases
              .map(
                (release) => project?.environments.find((item) => item.id === release.environment_id)?.name,
              )
              .filter(Boolean);
            return (
              <article className={styles.summaryCard} key={service.service_id}>
                <h2>{service.specification.service_name}</h2>
                <p>
                  Port {service.specification.port} · {source?.slug ?? "Connected repository"}
                </p>
                <small>
                  {service.specification.dockerfile} · {source?.default_branch ?? "default branch"} ·{" "}
                  {service.specification.health_check.path}
                </small>
                <StatusBadge variant="resource" status={activeEnvironments.length ? "ready" : "neutral"}>
                  {activeEnvironments.length ? "Active" : "Configured"}
                </StatusBadge>
              </article>
            );
          })
        ) : null}
        {!loading && services.length === 0 && (
          <article className={`${styles.summaryCard} ${styles.emptyCard}`}>
            <h2>No services yet</h2>
            <p>
              {repositories.length
                ? "Configure a deployable service from a connected repository."
                : "Connect a repository before adding a deployable service."}
            </p>
            <Link
              href={
                repositories.length
                  ? "#service-configuration"
                  : `/dashboard/projects/${projectId}/integrations`
              }
            >
              {repositories.length ? "Configure service" : "Connect source code"}
            </Link>
          </article>
        )}
        {repositories.length ? (
          <article className={styles.summaryCard}>
            <h2>{repositories[0].slug}</h2>
            <p>Connected GitHub repository</p>
            <small>
              {repositories[0].default_branch} ·{" "}
              {services.some((service) => service.source_repository_id === repositories[0].id)
                ? "Dockerfile configured"
                : "Default branch"}
            </small>
            <StatusBadge variant="resource" status="ready">
              Connected
            </StatusBadge>
          </article>
        ) : null}
      </section>
      {canConfigure ? (
        <section
          className={`panel ${styles.configuration}`}
          id="service-configuration"
          aria-labelledby="new-service-title"
        >
          <header className={styles.configurationHeading}>
            <div>
              <h2 id="new-service-title">Runtime configuration</h2>
              <p>
                {selectedRepository?.slug ?? "Select a connected repository"} · supported build and runtime
                settings
              </p>
            </div>
          </header>
          {!repositories.length ? (
            <p className="notice">Connect a repository before creating a service.</p>
          ) : (
            <form className={styles.form} onSubmit={createService}>
              <div className={styles.runtimeFields}>
                <label>
                  Dockerfile
                  <input
                    required
                    maxLength={255}
                    value={dockerfile}
                    onChange={(event) => setDockerfile(event.target.value)}
                  />
                </label>
                <label>
                  Container port
                  <input
                    required
                    type="number"
                    min={1}
                    max={65535}
                    value={port}
                    onChange={(event) => setPort(event.target.value)}
                  />
                </label>
                <label>
                  Health endpoint
                  <input
                    required
                    maxLength={1024}
                    value={healthPath}
                    onChange={(event) => setHealthPath(event.target.value)}
                  />
                </label>
              </div>
              <details className={styles.advancedSettings}>
                <summary>Service and deployment options</summary>
                <div className={styles.advancedFields}>
                  <label>
                    Connected repository
                    <select
                      required
                      value={repositoryId}
                      onChange={(event) => setRepositoryId(event.target.value)}
                    >
                      {repositories.map((repository) => (
                        <option key={repository.id} value={repository.id}>
                          {repository.slug}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Service name
                    <input
                      required
                      pattern="[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?"
                      maxLength={63}
                      value={serviceName}
                      onChange={(event) => setServiceName(event.target.value)}
                      placeholder="web"
                    />
                  </label>
                  <label>
                    Build context
                    <input
                      required
                      maxLength={255}
                      value={buildContext}
                      onChange={(event) => setBuildContext(event.target.value)}
                    />
                  </label>
                  <label>
                    CPU request
                    <select value={cpu} onChange={(event) => setCpu(event.target.value)}>
                      {cpuOptions.map((value) => (
                        <option key={value} value={value}>
                          {value / 1000} vCPU
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Memory request
                    <select value={memory} onChange={(event) => setMemory(event.target.value)}>
                      {memoryOptions.map((value) => (
                        <option key={value} value={value}>
                          {value >= 1024 ? `${value / 1024} GB` : `${value} MB`}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    PostgreSQL dependency
                    <select
                      value={postgresVersion}
                      onChange={(event) => setPostgresVersion(event.target.value)}
                    >
                      <option value="">None</option>
                      <option value="16">PostgreSQL 16</option>
                      <option value="17">PostgreSQL 17</option>
                    </select>
                  </label>
                  <label>
                    Pull request previews
                    <select
                      value={previewLifetime}
                      onChange={(event) => setPreviewLifetime(event.target.value)}
                    >
                      <option value="0">Disabled</option>
                      <option value="1">1 hour</option>
                      <option value="24">24 hours</option>
                      <option value="72">3 days</option>
                      <option value="168">7 days</option>
                      <option value="720">30 days</option>
                    </select>
                  </label>
                </div>
                <p className="field-hint">Runtime values and secret references cannot be managed here yet.</p>
              </details>
              {reviewing && (
                <div className={styles.reviewSummary} role="status">
                  <strong>Review service settings</strong>
                  <span>
                    {serviceName} · {selectedRepository?.slug} · {dockerfile} · port {port} · {healthPath}
                  </span>
                </div>
              )}
              <div className={styles.formActions}>
                {reviewing && (
                  <button
                    className="secondary-button"
                    type="button"
                    disabled={busy}
                    onClick={() => setReviewing(false)}
                  >
                    Back to editing
                  </button>
                )}
                <button className="primary-button" disabled={busy || !repositoryId || !serviceName.trim()}>
                  {busy ? "Saving…" : reviewing ? "Save service configuration" : "Review service settings"}
                </button>
              </div>
            </form>
          )}
        </section>
      ) : (
        <p className="notice">
          Service changes require project administrator access or explicit repository editor capabilities.
        </p>
      )}
    </div>
  );
}
