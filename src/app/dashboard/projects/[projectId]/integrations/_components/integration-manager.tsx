"use client";

import styles from "./integration-manager.module.css";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import {
  connectGithub,
  connectProjectRepository,
  disconnectConnector,
  listAvailableRepositories,
  listConnectors,
} from "@/lib/api/integrations";
import { useWorkspace } from "@/providers/workspace-provider";
import type { AvailableRepository, ProjectConnector as Connector } from "@/lib/api/contracts";

export function IntegrationManager() {
  const { project, principal } = useWorkspace();
  const projectId = project?.project_id ?? "";
  const canManage =
    principal?.memberships.some(
      (membership) => membership.project_id === projectId && membership.role === "admin",
    ) ?? false;
  const [connectors, setConnectors] = useState<Connector[]>([]);
  const [available, setAvailable] = useState<Record<string, AvailableRepository[]>>({});
  const [discoveryLoaded, setDiscoveryLoaded] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState("");
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [discoveryLoading, setDiscoveryLoading] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!projectId) return;
      const generation = apiGeneration();
      setLoading(true);
      try {
        const rows = await listConnectors(projectId, signal);
        if (!isApiGenerationCurrent(generation)) return;
        setConnectors(rows);
        setError("");
      } catch (cause) {
        if (!isStaleRequest(cause) && !signal?.aborted && isApiGenerationCurrent(generation))
          setError(cause instanceof Error ? cause.message : "Unable to load provider connections");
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

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || !token) return;
    const secret = token;
    setToken("");
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await connectGithub(projectId, secret);
      setNotice("GitHub connected.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not connect GitHub");
    } finally {
      setBusy(false);
    }
  }

  async function discover(connector: Connector) {
    if (!canManage) return;
    setSelected(connector.id);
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

  async function remove(connector: Connector) {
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
      setNotice("Connection removed.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove connection");
    } finally {
      setBusy(false);
    }
  }

  async function connectRepository(connector: Connector, repository: AvailableRepository) {
    if (!canManage) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await connectProjectRepository(projectId, connector.id, repository.provider_repository_id);
      setNotice(`${repository.slug} connected.`);
      await discover(connector);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not connect repository");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`content-wrap ${styles.page}`}>
      <header className="page-heading">
        <div>
          <div className="eyebrow">PROJECT ADMINISTRATION</div>
          <h1>Integrations</h1>
          <p>Connect GitHub and discover repositories available to this project.</p>
        </div>
        <button className="secondary-button" onClick={() => void load()}>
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
      <section className="panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">PROVIDER ACCESS</div>
            <h2>GitHub</h2>
          </div>
        </div>
        {canManage ? (
          <form className={`request-form ${styles.tokenForm}`} onSubmit={connect}>
            <label>
              GitHub access token
              <input
                type="password"
                autoComplete="off"
                value={token}
                onChange={(event) => setToken(event.target.value)}
                placeholder="Paste token for this connection"
                required
              />
            </label>
            <small>
              Used only for the connection request. It is not stored in browser storage or shown again.
            </small>
            <button className="primary-button" disabled={busy || !token}>
              Connect GitHub
            </button>
          </form>
        ) : (
          <p className="field-hint">Only project administrators can manage provider connections.</p>
        )}
      </section>
      <section className={`panel overview-list ${styles.connections}`}>
        <header className="panel-heading">
          <div>
            <div className="eyebrow">CONNECTED ACCOUNTS</div>
            <h2>Connections</h2>
          </div>
        </header>
        {loading ? (
          <p role="status">Loading provider connections…</p>
        ) : connectors.length ? (
          connectors.map((connector) => (
            <div className="integration-row" key={connector.id}>
              <div>
                <strong>
                  {connector.provider} · {connector.account}
                </strong>
                <small>Connected {new Date(connector.connected_at).toLocaleString()}</small>
              </div>
              {canManage && (
                <>
                  <button className="secondary-button" disabled={busy} onClick={() => void remove(connector)}>
                    Disconnect
                  </button>
                  <button
                    className="secondary-button"
                    disabled={discoveryLoading === connector.id}
                    onClick={() => void discover(connector)}
                    aria-expanded={selected === connector.id}
                  >
                    Discover repositories
                  </button>
                </>
              )}
              {selected === connector.id && (
                <div className="available-repos">
                  {discoveryLoading === connector.id ? (
                    <p role="status">Checking GitHub repositories…</p>
                  ) : available[connector.id]?.length ? (
                    available[connector.id].map((repository) => (
                      <div key={repository.provider_repository_id}>
                        <span>
                          {repository.slug}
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
                    ))
                  ) : discoveryLoaded[connector.id] ? (
                    <p className="empty-state">No additional repositories are available.</p>
                  ) : null}
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="empty-state">No GitHub connection for this project.</div>
        )}
      </section>
    </div>
  );
}
