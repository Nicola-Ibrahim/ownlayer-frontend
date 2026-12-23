"use client";

import { alertClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import { listRepositories } from "@/lib/api/repositories";
import { listConnectors } from "@/lib/api/integrations";
import { useWorkspace } from "@/providers/workspace-provider";
import type { ProjectConnector, ProjectRepository as Repository } from "@/lib/api/contracts";
import { hasProjectAdminAccess } from "@/lib/project-access";

export function RepositoryList() {
  const { project, principal } = useWorkspace();
  const projectId = project?.project_id ?? "";
  const canManage = hasProjectAdminAccess(project, principal);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [connectors, setConnectors] = useState<ProjectConnector[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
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

  return (
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10 grid content-start gap-5">
      <header className="flex min-h-[75px] items-start justify-between gap-4 max-[740px]:grid max-[740px]:gap-3">
        <div>
          <h1 className="mb-1 text-[29px] font-semibold leading-[35px] tracking-[-.04em] max-[740px]:mb-0 max-[740px]:text-[26px] max-[740px]:leading-[44px]">
            Repositories
          </h1>
          <p className="text-[13px]">
            Manage connected project repositories and inspect their source configuration.
          </p>
        </div>
        {canManage && (
          <Link
            className={buttonClassName("primary", "min-w-[210px] max-[740px]:!w-full max-[740px]:!min-h-11")}
            href={`/dashboard/projects/${projectId}/integrations`}
          >
            Connect repository
          </Link>
        )}
      </header>
      {error && (
        <p className={alertClassName("error")} role="alert">
          {error}
          <button className={buttonClassName("secondary")} onClick={() => void load()}>
            Retry
          </button>
        </p>
      )}
      <div className="grid min-w-0 gap-4">
        <div className="flex min-h-[42px] items-center justify-between gap-4 max-[740px]:items-start max-[740px]:flex-col">
          <input
            className="h-[42px] w-[min(100%,340px)] rounded-lg border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-sm text-ownlayer-text max-[740px]:w-full"
            type="search"
            aria-label="Search repositories"
            placeholder="Search repositories"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <small className="whitespace-nowrap text-[13px] text-ownlayer-muted">
            {repositories.length} connected repositories
          </small>
        </div>
        <div className="grid min-w-0 grid-cols-[minmax(0,2.045fr)_minmax(300px,1fr)] items-start gap-6 max-[1100px]:grid-cols-1">
          <div className="min-w-0">
            <section
              className="grid min-w-0 gap-4 rounded-xl border border-ownlayer-border bg-ownlayer-surface p-6"
              aria-label="Connected repositories"
            >
              {loading ? (
                <p role="status">Loading repositories…</p>
              ) : visible.length ? (
                <div className="grid min-w-0 gap-4">
                  {visible.map((repository) => (
                    <article
                      className="relative grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-[10px] gap-y-[10px] rounded-xl border border-ownlayer-border bg-ownlayer-surface-subtle p-4"
                      key={repository.id}
                    >
                      <div className="grid h-10 min-w-0 content-center gap-1">
                        <strong className="overflow-hidden text-ellipsis text-[17px] font-semibold leading-[23px] [overflow-wrap:anywhere]">
                          {repository.slug}
                        </strong>
                        <small className="text-[13px] leading-[18px] text-ownlayer-muted">
                          {repository.provider === "github" ? "GitHub" : repository.provider} ·{" "}
                          {repository.default_branch} · connected
                        </small>
                      </div>
                      <span className="flex h-8 w-[128px] items-center whitespace-nowrap rounded-md bg-ownlayer-success-subtle px-2 text-xs text-ownlayer-success">
                        ✓ {repository.connected ? "Connected" : "Disconnected"}
                      </span>
                      <div className="col-span-full flex flex-wrap items-center gap-2">
                        <Link
                          className={buttonClassName("secondary", "h-11 w-[158px] justify-center")}
                          href={`/dashboard/projects/${projectId}/repositories/${repository.id}`}
                        >
                          {repository.capabilities?.can_read ? "Inspect source" : "Open repository"}
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="rounded-md border border-ownlayer-border bg-ownlayer-surface-subtle p-4 text-[13px] text-ownlayer-muted">
                  {repositories.length
                    ? "No repositories match your search."
                    : "No repositories connected. Connect GitHub to discover repositories."}
                </div>
              )}
            </section>
          </div>
          <aside className="grid min-w-0 content-start gap-[14px] rounded-xl border border-ownlayer-border bg-ownlayer-surface p-6">
            <h2 className="mb-0 text-[18px] font-semibold">GitHub App</h2>
            <p className="m-0 text-[13px] text-ownlayer-muted">
              Verified GitHub connection for this project.
            </p>
            {connectors.some((connector) => connector.connected) ? (
              <>
                <span className="flex h-8 w-[132px] items-center rounded-md bg-ownlayer-success-subtle px-2 text-xs text-ownlayer-success">
                  ✓ Connected
                </span>
                <dl className="grid min-w-0 gap-1 border-y border-ownlayer-border py-[10px]">
                  <dt className="text-[10px] text-ownlayer-muted">Account</dt>
                  <dd className="m-0 text-sm">
                    {connectors.find((connector) => connector.connected)?.account}
                  </dd>
                </dl>
              </>
            ) : (
              <p className="rounded-md border border-ownlayer-border bg-ownlayer-surface-subtle p-3 text-xs text-ownlayer-muted">
                No GitHub account is connected.
              </p>
            )}
            <Link
              className={buttonClassName("secondary", "h-11 w-[192px] justify-center")}
              href={`/dashboard/projects/${projectId}/integrations`}
            >
              Manage connections
            </Link>
            <Link
              className={buttonClassName("secondary", "h-11 w-[180px] justify-center")}
              href={`/dashboard/projects/${projectId}/integrations`}
            >
              Import local ZIP
            </Link>
          </aside>
        </div>
      </div>
    </div>
  );
}
