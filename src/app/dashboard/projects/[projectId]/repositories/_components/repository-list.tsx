"use client";

import styles from "./repository-list.module.css";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import { listRepositories } from "@/lib/api/repositories";
import { disconnectProjectRepository } from "@/lib/api/integrations";
import { useWorkspace } from "@/providers/workspace-provider";
import type { ProjectRepository as Repository } from "@/lib/api/contracts";

export function RepositoryList() {
  const { project, principal } = useWorkspace();
  const projectId = project?.project_id ?? "";
  const canManage =
    principal?.memberships.some(
      (membership) => membership.project_id === projectId && membership.role === "admin",
    ) ?? false;
  const [repositories, setRepositories] = useState<Repository[]>([]);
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
        const rows = await listRepositories(projectId, signal);
        if (!isApiGenerationCurrent(generation)) return;
        setRepositories(rows);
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
      <header className="page-heading">
        <div>
          <div className="eyebrow">{project?.name}</div>
          <h1>Repositories</h1>
          <p>Connected source repositories and their default branches.</p>
        </div>
        <div className="actions">
          {canManage && (
            <Link className="primary-button" href={`/dashboard/projects/${projectId}/integrations`}>
              Connect repository
            </Link>
          )}
          <button className="secondary-button" onClick={() => void load()}>
            Refresh
          </button>
        </div>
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
      <section className="panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">SOURCE CONTROL</div>
            <h2>Connected repositories</h2>
          </div>
        </div>
        <div className="toolbar">
          <input
            className="search"
            type="search"
            aria-label="Search repositories"
            placeholder="Search repositories…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <small>{repositories.length} connected</small>
        </div>
        {loading ? (
          <p role="status">Loading repositories…</p>
        ) : visible.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Repository</th>
                  <th>Provider</th>
                  <th>Default branch</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((repository) => (
                  <tr key={repository.id}>
                    <td>
                      <Link href={`/dashboard/projects/${projectId}/repositories/${repository.id}`}>
                        {repository.slug}
                      </Link>{" "}
                      ·{" "}
                      <a href={repository.web_url} target="_blank" rel="noreferrer">
                        Provider ↗
                      </a>
                    </td>
                    <td>{repository.provider}</td>
                    <td className="mono">{repository.default_branch}</td>
                    <td className={styles.actionsCell}>
                      {canManage && (
                        <button
                          className="secondary-button"
                          disabled={busy}
                          onClick={() => void disconnect(repository)}
                        >
                          Disconnect
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            {repositories.length
              ? "No repositories match your search."
              : "No repositories connected. Connect GitHub in Integrations to discover repositories."}
          </div>
        )}
        <p>
          <Link href={`/dashboard/projects/${projectId}/integrations`}>Manage integrations →</Link>
        </p>
      </section>
    </div>
  );
}
