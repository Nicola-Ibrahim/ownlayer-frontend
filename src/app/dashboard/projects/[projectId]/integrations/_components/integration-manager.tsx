"use client";

import { alertClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import {
  connectProjectRepository,
  disconnectConnector,
  listAvailableRepositories,
  listConnectors,
  startGithubAuthorization,
} from "@/lib/api/integrations";
import { listRepositories } from "@/lib/api/repositories";
import { useWorkspace } from "@/providers/workspace-provider";
import type { AvailableRepository, ProjectConnector, ProjectRepository } from "@/lib/api/contracts";
import { SourceImport } from "./source-import";
import { useConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { hasProjectAdminAccess } from "@/lib/project-access";

function officialGithubAuthorizationUrl(value: string) {
  const url = new URL(value);
  return (
    url.protocol === "https:" &&
    url.hostname === "github.com" &&
    (/^\/apps\/[^/]+\/installations\/new$/.test(url.pathname) || url.pathname === "/login/oauth/authorize")
  );
}

export function IntegrationManager() {
  const { confirm, confirmationDialog } = useConfirmationDialog();
  const { project, principal } = useWorkspace();
  const projectId = project?.project_id ?? "";
  const search = useSearchParams();
  const canManage = hasProjectAdminAccess(project, principal);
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
  const [archiveReviewMode, setArchiveReviewMode] = useState(false);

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
    if (!canManage) return;
    if (
      !(await confirm({
        title: `Disconnect ${connector.account}?`,
        description: "Connected repositories may prevent this operation.",
        confirmLabel: "Disconnect",
        tone: "danger",
      }))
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

  return (
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10 @container grid content-start gap-5">
      {confirmationDialog}
      <header
        className={`flex min-h-[75px] items-start justify-between gap-4 max-[740px]:grid max-[740px]:gap-3 ${archiveReviewMode ? "hidden" : ""}`}
      >
        <div>
          <h1 className="mb-1 text-[29px] font-semibold leading-[35px] tracking-[-.04em] max-[740px]:mb-0 max-[740px]:text-[26px] max-[740px]:leading-[44px]">
            Source control
          </h1>
          <p className="text-[13px]">Manage authorized GitHub connections and connect repositories.</p>
        </div>
        {canManage && (
          <button
            className={buttonClassName(
              "secondary",
              "min-h-11 w-[198px] whitespace-nowrap px-4 max-[740px]:w-full",
            )}
            onClick={() => void connectGithub()}
            disabled={authorizationBusy}
          >
            {authorizationBusy ? "Opening GitHub…" : "Connect GitHub ↗"}
          </button>
        )}
      </header>
      {error && (
        <p className={alertClassName("error")} role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className={alertClassName("success")} role="status">
          {notice}
        </p>
      )}

      <div
        className={`grid min-w-0 grid-cols-[minmax(0,1.72fr)_minmax(250px,0.88fr)] items-start gap-4 max-[1100px]:grid-cols-1 ${archiveReviewMode ? "grid-cols-[minmax(0,2.045fr)_minmax(250px,1fr)] gap-6 max-[640px]:grid-cols-1 [&_.provider-card]:hidden [&_.access-note]:hidden [&_.side-column]:contents" : ""}`}
      >
        <section
          className="provider-card grid min-w-0 gap-3 rounded-lg border border-ownlayer-border bg-ownlayer-surface !p-4"
          aria-labelledby="connections-heading"
        >
          <header className="flex items-center justify-between gap-3">
            <h2 className="mb-0 text-[18px] font-semibold" id="connections-heading">
              GitHub connections
            </h2>
          </header>
          {loading ? (
            <p role="status">Loading GitHub connections…</p>
          ) : connectors.length ? (
            connectors.map((connector) => (
              <div
                className="mt-3 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-ownlayer-border bg-ownlayer-surface-subtle p-4"
                key={connector.id}
              >
                <div className="col-start-1 grid min-w-0 gap-[5px]">
                  <strong className="[overflow-wrap:anywhere] text-lg font-semibold">
                    {connector.account}
                  </strong>
                  <small className="text-[13px] text-ownlayer-muted">
                    {connector.connected
                      ? "GitHub App · verified account"
                      : "Authorization needs to be completed again."}
                  </small>
                </div>
                <span
                  className={`col-start-2 row-start-1 justify-self-end rounded-md px-2 py-1 text-[11px] font-medium ${connector.connected ? "bg-ownlayer-success-subtle text-ownlayer-success" : "bg-ownlayer-warning-subtle text-ownlayer-warning"}`}
                >
                  {connector.connected ? "✓ Connected" : "Disconnected"}
                </span>
                {canManage && connector.connected && (
                  <div className="col-span-full flex flex-wrap gap-2">
                    <button
                      className={buttonClassName("primary", "min-h-11 w-[198px]")}
                      disabled={discoveryLoading === connector.id}
                      onClick={() => void discover(connector)}
                      aria-expanded={selected === connector.id}
                    >
                      {discoveryLoading === connector.id ? "Loading repositories…" : "Discover repositories"}
                    </button>
                    <button
                      className={buttonClassName("danger", "min-h-11 w-[143px]")}
                      disabled={busy}
                      onClick={() => void removeConnector(connector)}
                    >
                      Disconnect
                    </button>
                  </div>
                )}
                {selected === connector.id && (
                  <div className="col-span-full mt-2 grid min-w-0 flex-[1_1_100%] gap-[10px] rounded-lg border border-ownlayer-border bg-ownlayer-surface-subtle p-4">
                    {discoveryLoading === connector.id ? (
                      <p role="status">Loading repositories from GitHub…</p>
                    ) : available[connector.id]?.length ? (
                      <>
                        <label className="grid min-w-0 max-w-[310px] gap-1.5 text-xs">
                          Search available repositories
                          <input
                            className="min-h-10 w-full rounded-[var(--radius-sm)] border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-[13px] text-ownlayer-text"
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
                            <div
                              className="flex min-w-0 items-center justify-between gap-4 rounded-lg border border-ownlayer-border bg-ownlayer-surface-subtle p-3 max-[640px]:flex-col max-[640px]:items-start"
                              key={repository.provider_repository_id}
                            >
                              <span className="grid min-w-0 gap-[5px]">
                                <strong className="[overflow-wrap:anywhere]">{repository.slug}</strong>
                                <small className="text-[13px] text-ownlayer-muted">
                                  {repository.private ? "Private" : "Public"} · {repository.default_branch}
                                </small>
                              </span>
                              <button
                                className={buttonClassName("secondary", "min-w-[154px] justify-center")}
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
                        ) && <EmptyState>No repositories match this search.</EmptyState>}
                      </>
                    ) : discoveryLoaded[connector.id] ? (
                      <EmptyState>No additional repositories are available.</EmptyState>
                    ) : null}
                  </div>
                )}
              </div>
            ))
          ) : (
            <EmptyState as="div">No GitHub account is connected to this project yet.</EmptyState>
          )}
          <div className="mt-3 grid min-w-0 gap-3 border-t border-ownlayer-border pt-[14px]">
            <header className="flex items-center justify-between gap-3">
              <h3 className="mb-0 text-[17px] font-semibold" id="repositories-heading">
                Connected project repositories
              </h3>
            </header>
            {loading ? (
              <p role="status">Loading connected repositories…</p>
            ) : connectedRepositories.length ? (
              connectedRepositories.map((repository) => (
                <div
                  className="flex min-h-[68px] min-w-0 items-center gap-3 rounded-lg bg-ownlayer-selection px-[14px] py-2.5"
                  key={repository.id}
                >
                  <span
                    className="grid min-w-0 size-6 shrink-0 place-items-center rounded-full border border-ownlayer-border bg-ownlayer-brand-subtle text-ownlayer-success"
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                  <span className="grid min-w-0 flex-1 gap-1">
                    <strong className="text-[15px] font-medium [overflow-wrap:anywhere]">
                      {repository.slug}
                    </strong>
                    <small className="text-[13px] text-ownlayer-muted">
                      {repository.provider} · {repository.default_branch} · connected
                    </small>
                  </span>
                  <span className="inline-flex min-h-[30px] min-w-20 items-center justify-center rounded-[7px] bg-ownlayer-brand-subtle px-2.5 py-[5px] text-[11px] text-ownlayer-success">
                    Selected
                  </span>
                </div>
              ))
            ) : (
              <EmptyState as="div">
                Connect GitHub, then choose a repository to add it to this project.
              </EmptyState>
            )}
            {!!connectedRepositories.length && (
              <Link
                className={buttonClassName("secondary", "mt-[10px] w-fit")}
                href={`/dashboard/projects/${encodeURIComponent(projectId)}/repositories`}
              >
                View connected repositories
              </Link>
            )}
          </div>
        </section>
        <aside className="side-column grid min-w-0 content-start gap-[14px]">
          <SourceImport
            projectId={projectId}
            connectors={connectors}
            canManage={canManage}
            onPublished={load}
            onWorkflowModeChange={setArchiveReviewMode}
          />
          <section className="access-note rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4">
            <div className="rounded-lg bg-ownlayer-info-subtle p-[14px]">
              <strong className="text-xs text-ownlayer-info">Repository-level access</strong>
              <p className="mt-1.5 text-xs leading-[1.5] text-ownlayer-text">
                Ownlayer only lists repositories returned by the verified GitHub connection.
              </p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
