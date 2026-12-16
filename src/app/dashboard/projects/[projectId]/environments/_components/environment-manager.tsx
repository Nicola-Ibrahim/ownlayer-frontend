"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { createProjectEnvironment, updateEnvironmentPolicy } from "@/lib/api/projects";
import type { Environment } from "@/lib/api/contracts";
import { useWorkspace } from "@/providers/workspace-provider";
import { listProjectServices } from "@/lib/api/services";
import type { ProjectService } from "@/lib/api/services";
import { listCustomerServers } from "@/lib/api/infrastructure";
import type { CustomerServer } from "@/lib/api/infrastructure";
import { StatusBadge } from "@/components/ui/status-badge";
import styles from "./environment-manager.module.css";

export function EnvironmentManager() {
  const { project, principal, refresh } = useWorkspace();
  const [name, setName] = useState("");
  const [lifetime, setLifetime] = useState<Environment["lifetime"]>("persistent");
  const [maximumHours, setMaximumHours] = useState("24");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [services, setServices] = useState<ProjectService[]>([]);
  const [servers, setServers] = useState<CustomerServer[]>([]);
  const projectId = project?.project_id ?? "";
  const isAdmin = principal?.memberships.some(
    (membership) => membership.project_id === projectId && membership.role === "admin",
  );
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
      ]).then(([serviceResult, serverResult]) => {
        if (controller.signal.aborted) return;
        if (serviceResult.status === "fulfilled") setServices(serviceResult.value);
        if (serverResult.status === "fulfilled") setServers(serverResult.value);
      });
    });
    return () => controller.abort();
  }, [project]);

  async function createEnvironment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project || !name.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await createProjectEnvironment(project.project_id, {
        name: name.trim(),
        lifetime,
        maximum_lifetime_seconds: lifetime === "ephemeral" ? Number(maximumHours) * 3600 : null,
      });
      setName("");
      setNotice("Environment created.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create environment.");
    } finally {
      setBusy(false);
    }
  }

  async function changeLifetime(environment: Environment) {
    const nextLifetime = environment.lifetime === "persistent" ? "ephemeral" : "persistent";
    const warning =
      nextLifetime === "persistent"
        ? "Make this environment persistent? Its resources will no longer expire automatically and may continue to incur cost."
        : "Make this environment temporary? Its resources may be removed when its configured lifetime expires.";
    if (!window.confirm(warning)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await updateEnvironmentPolicy(projectId, environment.id, {
        lifetime: nextLifetime,
        maximum_lifetime_seconds:
          nextLifetime === "persistent" ? null : (environment.maximum_lifetime_seconds ?? 86400),
      });
      setNotice("Environment policy updated.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update environment policy.");
    } finally {
      setBusy(false);
    }
  }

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
      <article className={styles.card}>
        <h2>{environment.name}</h2>
        <p>{environment.domain || "Endpoint not assigned"}</p>
        <small>
          {server
            ? `${isTemporary ? "Temporary" : "Persistent"} · ${server.name}`
            : environment.customer_server_id
              ? `${isTemporary ? "Temporary" : "Persistent"} · Assigned server unavailable`
              : `${isTemporary ? "Temporary" : "Persistent"} · No server assigned`}
        </small>
        <StatusBadge variant="resource" status={badgeStatus}>
          {serverStatus.replaceAll("_", " ")}
        </StatusBadge>
        {isAdmin && (
          <details className={styles.environmentActions}>
            <summary>Environment actions</summary>
            <div>
              <Link href={`/dashboard/projects/${projectId}/resources`}>View resources</Link>
              <button
                className="secondary-button"
                disabled={busy}
                onClick={() => void changeLifetime(environment)}
              >
                {isTemporary ? "Make persistent" : "Make temporary"}
              </button>
            </div>
          </details>
        )}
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
    <div className={`content-wrap ${styles.page}`}>
      <header className={`page-heading ${styles.pageHeading}`}>
        <div>
          <h1>Environments</h1>
          <p>Persistent application environments are separate from expiring preview resources.</p>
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
      <section className={styles.environmentGrid} aria-label="Persistent environments">
        {persistent.length ? (
          persistent.map((environment) => <EnvironmentCard key={environment.id} environment={environment} />)
        ) : (
          <article className={`${styles.card} ${styles.emptyCard}`}>
            <h2>No persistent environments</h2>
            <p>Create development and production environments before delivery.</p>
          </article>
        )}
        {activeReleases.length ? (
          activeReleases.map(({ serviceName, environmentName, release }) => (
            <article className={styles.card} key={release.deployment_id}>
              <h2>{serviceName}</h2>
              <p>Active release · {environmentName}</p>
              <small>Activated {new Date(release.activated_at).toLocaleDateString()}</small>
              <StatusBadge variant="resource" status="ready">
                Active
              </StatusBadge>
            </article>
          ))
        ) : (
          <article className={`${styles.card} ${styles.emptyCard}`}>
            <h2>No active release</h2>
            <p>A release appears here when a service is active in an environment.</p>
          </article>
        )}
      </section>
      <section
        className={`panel ${styles.infrastructure}`}
        aria-labelledby="environment-infrastructure-heading"
      >
        <h2 id="environment-infrastructure-heading">Customer-owned infrastructure</h2>
        {persistent.length ? (
          <ul>
            {persistent.map((environment) => {
              const server = servers.find((item) => item.server_id === environment.customer_server_id);
              return (
                <li key={environment.id}>
                  <span>{environment.name}</span>
                  <span>
                    {server
                      ? `${server.name} · ${server.status.replaceAll("_", " ")}`
                      : "No verified assignment"}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p>No persistent environment assignments are configured.</p>
        )}
        <Link href={`/dashboard/projects/${projectId}/infrastructure`}>Manage infrastructure</Link>
      </section>
      <section className={`panel ${styles.previews}`} aria-labelledby="environment-previews-heading">
        <header>
          <div>
            <h2 id="environment-previews-heading">PR previews</h2>
            <p>
              Temporary environments expire according to their configured lifetime. Persistent environments do
              not.
            </p>
          </div>
          <span>{temporary.length} configured</span>
        </header>
        {temporary.length ? (
          <div className={styles.previewList}>
            {temporary.map((environment) => (
              <article key={environment.id}>
                <strong>{environment.name}</strong>
                <span>{environment.domain ?? "Endpoint not assigned"}</span>
                <span>Up to {Math.floor((environment.maximum_lifetime_seconds ?? 86400) / 3600)} hours</span>
              </article>
            ))}
          </div>
        ) : (
          <p>No temporary environments configured.</p>
        )}
      </section>
      {isAdmin ? (
        <details className={`panel ${styles.create}`}>
          <summary>Create or update environment policy</summary>
          <div className={styles.createContent}>
            <div>
              <h2 id="create-heading">Create an environment</h2>
              <p>Assign a server and domain separately after the environment is created.</p>
            </div>
            <form className={styles.form} onSubmit={(event) => void createEnvironment(event)}>
              <label>
                Environment name
                <input
                  required
                  maxLength={64}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. staging"
                />
              </label>
              <label>
                Lifetime
                <select
                  value={lifetime}
                  onChange={(event) => setLifetime(event.target.value as Environment["lifetime"])}
                >
                  <option value="persistent">Persistent</option>
                  <option value="ephemeral">Temporary</option>
                </select>
              </label>
              {lifetime === "ephemeral" && (
                <label>
                  Maximum lifetime in hours
                  <input
                    type="number"
                    min="1"
                    max="8760"
                    required
                    value={maximumHours}
                    onChange={(event) => setMaximumHours(event.target.value)}
                  />
                </label>
              )}
              <button className="primary-button" disabled={busy || !name.trim()}>
                {busy ? "Creating…" : "Create environment"}
              </button>
            </form>
          </div>
        </details>
      ) : (
        <p className="field-hint">
          Only project administrators can create environments or change their lifetime policy.
        </p>
      )}
    </div>
  );
}
