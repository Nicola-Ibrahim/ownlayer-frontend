"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import {
  connectProjectRepository,
  disconnectConnector,
  disconnectProjectRepository,
  listAvailableRepositories,
  listConnectors,
  startGithubAuthorization,
} from "@/lib/api/integrations";
import { listRepositories } from "@/lib/api/repositories";
import { useWorkspace } from "@/providers/workspace-provider";
import type { AvailableRepository, ProjectConnector, ProjectRepository } from "@/lib/api/contracts";
import { SourceImport } from "./source-import";
import styles from "./integration-manager.module.css";

function officialGithubAuthorizationUrl(value: string) {
  const url = new URL(value);
  return (
    url.protocol === "https:" &&
    url.hostname === "github.com" &&
    (/^\/apps\/[^/]+\/installations\/new$/.test(url.pathname) || url.pathname === "/login/oauth/authorize")
  );
}

export function IntegrationManager() {
  const { project, principal } = useWorkspace();
  const projectId = project?.project_id ?? "";
  const search = useSearchParams();
  const canManage =
    principal?.memberships.some(
      (membership) => membership.project_id === projectId && membership.role === "admin",
    ) ?? false;
  const [connectors, setConnectors] = useState<ProjectConnector[]>([]);
  const [repositories, setRepositories] = useState<ProjectRepository[]>([]);
  const [available, setAvailable] = useState<Record<string, AvailableRepository[]>>({});
  const [discoveryLoaded, setDiscoveryLoaded] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState("");
  const [repositorySearch, setRepositorySearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [authorizationBusy, setAuthorizationBusy] = useState(false);
  const [discoveryLoading, setDiscoveryLoading] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const connectedRepositories = useMemo(
    () => repositories.filter((repository) => repository.connected),
    [repositories],
  );

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!projectId) return;
      const generation = apiGeneration();
      setLoading(true);
      try {
        const [connections, repositoryRows] = await Promise.all([
          listConnectors(projectId, signal),
          listRepositories(projectId, signal),
        ]);
        if (!isApiGenerationCurrent(generation)) return;
        setConnectors(connections);
        setRepositories(repositoryRows);
        setError("");
      } catch (cause) {
        if (!isStaleRequest(cause) && !signal?.aborted && isApiGenerationCurrent(generation))
          setError(cause instanceof Error ? cause.message : "Unable to load source control");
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

  useEffect(() => {
    const state = search.get("github");
    if (state === "cancelled") {
      const timer = window.setTimeout(
        () => setNotice("GitHub authorization was cancelled. No connection was added."),
        0,
      );
      window.history.replaceState(window.history.state, "", window.location.pathname);
      return () => window.clearTimeout(timer);
    }
  }, [search]);

  async function connectGithub() {
    if (!canManage) return;
    setAuthorizationBusy(true);
    setError("");
    setNotice("");
    try {
      const { authorization_url } = await startGithubAuthorization(projectId);
      if (!officialGithubAuthorizationUrl(authorization_url))
        throw new Error("Ownlayer received an unexpected GitHub authorization destination.");
      window.location.assign(authorization_url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start GitHub authorization");
      setAuthorizationBusy(false);
    }
  }

  async function discover(connector: ProjectConnector) {
    if (!canManage || !connector.connected) return;
    setSelected(connector.id);
    setRepositorySearch("");
    setDiscoveryLoading(connector.id);
    setError("");
    try {
      const rows = await listAvailableRepositories(projectId, connector.id);
      setAvailable((current) => ({ ...current, [connector.id]: rows }));
      setDiscoveryLoaded((current) => ({ ...current, [connector.id]: true }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Repository discovery failed");
    } finally {
      setDiscoveryLoading("");
    }
  }

  async function removeConnector(connector: ProjectConnector) {
    if (
      !canManage ||
      !window.confirm(`Disconnect ${connector.account}? Connected repositories may prevent this operation.`)
    )
      return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await disconnectConnector(projectId, connector.id);
      setNotice("GitHub connection removed.");
      setSelected("");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove the GitHub connection");
    } finally {
      setBusy(false);
    }
  }

  async function connectRepository(connector: ProjectConnector, repository: AvailableRepository) {
    if (!canManage || !connector.connected) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await connectProjectRepository(projectId, connector.id, repository.provider_repository_id);
      setNotice(`${repository.slug} connected to this project.`);
      await load();
      await discover(connector);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not connect repository");
    } finally {
      setBusy(false);
    }
  }

  async function disconnectRepository(repository: ProjectRepository) {
    if (!canManage || !window.confirm(`Disconnect ${repository.slug} from this project?`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await disconnectProjectRepository(projectId, repository.id);
      setNotice(`${repository.slug} disconnected from this project.`);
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
          <div className="eyebrow">PROJECT / SOURCE CONTROL</div>
          <h1>Source control</h1>
          <p>Authorize GitHub, then choose which repositories are connected to this project.</p>
        </div>
        <button className="secondary-button" onClick={() => void load()} disabled={loading}>
          Refresh
        </button>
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

      <section className={`panel ${styles.connectionPanel}`} aria-labelledby="github-heading">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">SOURCE PROVIDER</div>
            <h2 id="github-heading">GitHub</h2>
            <p>Continue on GitHub to grant the permissions requested for this project.</p>
          </div>
          {canManage ? (
            <button
              className="primary-button"
              onClick={() => void connectGithub()}
              disabled={authorizationBusy}
            >
              {authorizationBusy
                ? "Opening GitHub…"
                : connectors.some((connector) => connector.connected)
                  ? "Connect another GitHub account"
                  : "Connect GitHub"}
            </button>
          ) : (
            <p className="field-hint">Only project administrators can manage provider connections.</p>
          )}
        </div>
        <p className={styles.connectionNote}>
          Ownlayer never asks you to paste a GitHub access token. GitHub handles authorization directly.
        </p>
      </section>

      <section className={`panel overview-list ${styles.connections}`} aria-labelledby="connections-heading">
        <header className="panel-heading">
          <div>
            <div className="eyebrow">AUTHORIZED PROVIDERS</div>
            <h2 id="connections-heading">Connections</h2>
          </div>
        </header>
        {loading ? (
          <p role="status">Loading GitHub connections…</p>
        ) : connectors.length ? (
          connectors.map((connector) => (
            <div className={styles.connectionRow} key={connector.id}>
              <div className={styles.connectionDetails}>
                <strong>
                  {connector.provider} · {connector.account}
                </strong>
                <small>
                  {connector.connected
                    ? `Connected ${new Date(connector.connected_at).toLocaleString()}`
                    : "Authorization needs to be completed again."}
                </small>
              </div>
              <span className={connector.connected ? styles.connectedState : styles.disconnectedState}>
                {connector.connected ? "Connected" : "Disconnected"}
              </span>
              {canManage && connector.connected && (
                <button
                  className="secondary-button"
                  disabled={discoveryLoading === connector.id}
                  onClick={() => void discover(connector)}
                  aria-expanded={selected === connector.id}
                >
                  {discoveryLoading === connector.id ? "Loading repositories…" : "Choose repositories"}
                </button>
              )}
              {canManage && connector.connected && (
                <button
                  className="secondary-button"
                  disabled={busy}
                  onClick={() => void removeConnector(connector)}
                >
                  Disconnect
                </button>
              )}
              {selected === connector.id && (
                <div className={styles.availableRepos}>
                  {discoveryLoading === connector.id ? (
                    <p role="status">Loading repositories from GitHub…</p>
                  ) : available[connector.id]?.length ? (
                    <>
                      <label className={styles.repositorySearch}>
                        Search available repositories
                        <input
                          type="search"
                          value={repositorySearch}
                          onChange={(event) => setRepositorySearch(event.target.value)}
                          placeholder="Search by repository name"
                        />
                      </label>
                      {available[connector.id]
                        .filter((repository) =>
                          `${repository.slug} ${repository.default_branch}`
                            .toLowerCase()
                            .includes(repositorySearch.toLowerCase()),
                        )
                        .map((repository) => (
                          <div className={styles.repositoryRow} key={repository.provider_repository_id}>
                            <span>
                              <strong>{repository.slug}</strong>
                              <small>
                                {repository.private ? "Private" : "Public"} · {repository.default_branch}
                              </small>
                            </span>
                            <button
                              className="secondary-button"
                              disabled={busy}
                              onClick={() => void connectRepository(connector, repository)}
                            >
                              Connect repository
                            </button>
                          </div>
                        ))}
                      {!available[connector.id].some((repository) =>
                        `${repository.slug} ${repository.default_branch}`
                          .toLowerCase()
                          .includes(repositorySearch.toLowerCase()),
                      ) && <p className="empty-state">No repositories match this search.</p>}
                    </>
                  ) : discoveryLoaded[connector.id] ? (
                    <p className="empty-state">No additional repositories are available.</p>
                  ) : null}
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="empty-state">No GitHub connection is authorized for this project.</div>
        )}
      </section>

      <section
        className={`panel overview-list ${styles.repositories}`}
        aria-labelledby="repositories-heading"
      >
        <header className="panel-heading">
          <div>
            <div className="eyebrow">PROJECT SOURCE</div>
            <h2 id="repositories-heading">Connected repositories</h2>
          </div>
          <span>{connectedRepositories.length} connected</span>
        </header>
        {loading ? (
          <p role="status">Loading connected repositories…</p>
        ) : connectedRepositories.length ? (
          connectedRepositories.map((repository) => (
            <div className={styles.repositoryRow} key={repository.id}>
              <span>
                <strong>{repository.slug}</strong>
                <small>
                  {repository.provider} · default branch {repository.default_branch}
                </small>
              </span>
              <div className={styles.repositoryActions}>
                <Link
                  className="secondary-button"
                  href={`/dashboard/projects/${encodeURIComponent(projectId)}/repositories/${encodeURIComponent(repository.id)}`}
                >
                  Inspect source
                </Link>
                {canManage && (
                  <button
                    className="secondary-button"
                    disabled={busy}
                    onClick={() => void disconnectRepository(repository)}
                  >
                    Disconnect
                  </button>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="empty-state">
            Connect GitHub, then choose a repository to add it to this project.
          </div>
        )}
      </section>
      <SourceImport projectId={projectId} connectors={connectors} canManage={canManage} onPublished={load} />
    </div>
  );
}
