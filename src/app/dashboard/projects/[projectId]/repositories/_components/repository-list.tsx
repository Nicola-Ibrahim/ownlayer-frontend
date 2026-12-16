"use client";

import styles from "./repository-list.module.css";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import { listRepositories } from "@/lib/api/repositories";
import { listConnectors } from "@/lib/api/integrations";
import { disconnectProjectRepository } from "@/lib/api/integrations";
import { useWorkspace } from "@/providers/workspace-provider";
import type { ProjectConnector, ProjectRepository as Repository } from "@/lib/api/contracts";

export function RepositoryList() {
  const { project, principal } = useWorkspace();
  const projectId = project?.project_id ?? "";
  const canManage =
    principal?.memberships.some(
      (membership) => membership.project_id === projectId && membership.role === "admin",
    ) ?? false;
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [connectors, setConnectors] = useState<ProjectConnector[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const visible = useMemo(
    () =>
      repositories.filter((repository) =>
        `${repository.slug} ${repository.provider} ${repository.default_branch}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [repositories, query],
  );

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!projectId) return;
      const generation = apiGeneration();
      setLoading(true);
      try {
        const [rows, connectorRows] = await Promise.all([
          listRepositories(projectId, signal),
          listConnectors(projectId, signal),
        ]);
        if (!isApiGenerationCurrent(generation)) return;
        setRepositories(rows);
        setConnectors(connectorRows);
        setError("");
      } catch (cause) {
        if (!isStaleRequest(cause) && !signal?.aborted && isApiGenerationCurrent(generation))
          setError(cause instanceof Error ? cause.message : "Unable to load repositories");
      } finally {
        if (!signal?.aborted && isApiGenerationCurrent(generation)) setLoading(false);
      }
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

  async function disconnect(repository: Repository) {
    if (!canManage || !window.confirm(`Disconnect ${repository.slug} from this project?`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await disconnectProjectRepository(projectId, repository.id);
      setNotice(`${repository.slug} disconnected.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not disconnect repository");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`content-wrap ${styles.page}`}>
      <header className={`page-heading ${styles.heading}`}>
        <div>
          <h1>Repositories</h1>
          <p>Manage connected project repositories and inspect their source configuration.</p>
        </div>
        {canManage && (
          <Link className="primary-button" href={`/dashboard/projects/${projectId}/integrations`}>
            Connect repository
          </Link>
        )}
      </header>
      {error && (
        <p className="alert error" role="alert">
          {error}
          <button className="secondary-button" onClick={() => void load()}>
            Retry
          </button>
        </p>
      )}
      {notice && (
        <p className="alert success" role="status">
          {notice}
        </p>
      )}
      <div className={styles.repositoryLayout}>
        <section className={`panel ${styles.repositoryPanel}`} aria-label="Connected repositories">
          <div className={styles.repositoryToolbar}>
            <input
              className="search"
              type="search"
              aria-label="Search repositories"
              placeholder="Search repositories"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <small>{repositories.length} connected repositories</small>
          </div>
          {loading ? (
            <p role="status">Loading repositories…</p>
          ) : visible.length ? (
            <div className={styles.repositoryCards}>
              {visible.map((repository) => (
                <article className={styles.repositoryCard} key={repository.id}>
                  <div className={styles.repositoryIdentity}>
                    <strong>{repository.slug}</strong>
                    <small>
                      {repository.provider} · {repository.default_branch}
                    </small>
                  </div>
                  <span className={styles.connectedState}>
                    ✓ {repository.connected ? "Connected" : "Disconnected"}
                  </span>
                  <div className={styles.repositoryActions}>
                    <Link
                      className="secondary-button"
                      href={`/dashboard/projects/${projectId}/repositories/${repository.id}`}
                    >
                      {repository.capabilities?.can_read ? "Inspect source" : "Open repository"}
                    </Link>
                    {canManage && (
                      <button
                        className="secondary-button"
                        disabled={busy}
                        onClick={() => void disconnect(repository)}
                      >
                        Disconnect
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              {repositories.length
                ? "No repositories match your search."
                : "No repositories connected. Connect GitHub to discover repositories."}
            </div>
          )}
        </section>
        <aside className={styles.accountPanel}>
          <h2>GitHub App</h2>
          <p>Verified GitHub connection for this project.</p>
          {connectors.some((connector) => connector.connected) ? (
            <>
              <span className={styles.connectedState}>✓ Connected</span>
              <dl>
                <dt>Account</dt>
                <dd>{connectors.find((connector) => connector.connected)?.account}</dd>
              </dl>
            </>
          ) : (
            <p className="empty-state">No GitHub account is connected.</p>
          )}
          <Link className="secondary-button" href={`/dashboard/projects/${projectId}/integrations`}>
            Manage connections
          </Link>
          <Link className="secondary-button" href={`/dashboard/projects/${projectId}/integrations`}>
            Import local ZIP
          </Link>
        </aside>
      </div>
    </div>
  );
}
