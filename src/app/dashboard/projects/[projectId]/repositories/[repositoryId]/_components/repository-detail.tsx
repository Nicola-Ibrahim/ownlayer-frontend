"use client";

import { alertClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { moveTabWithArrowKeys } from "@/components/ui/tab-keyboard";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import { dispatchWorkflow, listWorkflows } from "@/lib/api/delivery";
import { followEventStream, streamSourcePreparationEvents } from "@/lib/api/events";
import { disconnectProjectRepository } from "@/lib/api/integrations";
import {
  getRepository,
  getProjectOnboarding,
  getSourcePreparation,
  listRepositoryMembers,
  requestSourcePreparation,
  removeRepositoryMember,
  setRepositoryMember,
  type RepositoryMember,
  type SourcePreparation,
} from "@/lib/api/repositories";
import { useWorkspace } from "@/providers/workspace-provider";
import type { ProjectRepository as Repository, Workflow } from "@/lib/api/contracts";
import { useConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { hasProjectAdminAccess } from "@/lib/project-access";
import { StatusBadge } from "@/components/ui/status-badge";
import { RepositoryAccessPanel } from "./repository-access-panel";
import { RepositorySourceInspection } from "./repository-source-inspection";
type Member = RepositoryMember;
type Tab = "workflows" | "source" | "access";

export function RepositoryDetail({ id }: { id: string }) {
  const { confirm, confirmationDialog } = useConfirmationDialog();
  const { project, principal } = useWorkspace();
  const router = useRouter();
  const projectId = project?.project_id ?? "";
  const canManageAccess = hasProjectAdminAccess(project, principal);
  const [repo, setRepo] = useState<Repository | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [tab, setTab] = useState<Tab>("source");
  const [loading, setLoading] = useState(true);
  const [loadedScope, setLoadedScope] = useState("");
  const [workflowError, setWorkflowError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [running, setRunning] = useState("");
  const [newUserId, setNewUserId] = useState("");
  const [newRole, setNewRole] = useState<"editor" | "viewer">("viewer");
  const [preparation, setPreparation] = useState<SourcePreparation | null>(null);
  const [sourceRef, setSourceRef] = useState("");
  const [applicationModule, setApplicationModule] = useState("");
  const [manifestPath, setManifestPath] = useState("");
  const [preparationLoading, setPreparationLoading] = useState(false);
  const [preparationError, setPreparationError] = useState("");
  const loadSequence = useRef(0);
  const activeScope = useRef("");
  const mutationLock = useRef(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!projectId) return;
      const sequence = ++loadSequence.current;
      const generation = apiGeneration();
      const scope = `${projectId}:${id}`;
      const current = () =>
        !signal?.aborted &&
        sequence === loadSequence.current &&
        activeScope.current === scope &&
        isApiGenerationCurrent(generation);
      setLoading(true);
      setError("");
      setWorkflowError("");
      const [repositoryResult, membersResult, workflowsResult] = await Promise.allSettled([
        getRepository(projectId, id, signal),
        canManageAccess ? listRepositoryMembers(projectId, id, signal) : Promise.resolve([]),
        listWorkflows(projectId, id, signal),
      ]);
      if (!current()) return;
      if (repositoryResult.status === "fulfilled") setRepo(repositoryResult.value);
      else
        setError(
          repositoryResult.reason instanceof Error
            ? repositoryResult.reason.message
            : "Unable to load repository",
        );
      if (membersResult.status === "fulfilled") setMembers(membersResult.value);
      else
        setError(
          membersResult.reason instanceof Error
            ? membersResult.reason.message
            : "Unable to load repository access",
        );
      if (workflowsResult.status === "fulfilled") setWorkflows(workflowsResult.value);
      else
        setWorkflowError(
          workflowsResult.reason instanceof Error
            ? workflowsResult.reason.message
            : "Unable to load repository workflows",
        );
      if (current()) setLoading(false);
      if (current()) setLoadedScope(scope);
    },
    [projectId, id, canManageAccess],
  );

  useEffect(() => {
    activeScope.current = `${projectId}:${id}`;
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => {
      controller.abort();
      loadSequence.current += 1;
    };
  }, [load, projectId, id]);

  useEffect(() => {
    if (tab !== "source" || !projectId) return;
    const controller = new AbortController();
    queueMicrotask(() => {
      void (async () => {
        setPreparationLoading(true);
        setPreparationError("");
        try {
          const onboarding = await getProjectOnboarding(projectId, controller.signal);
          const preparationId =
            onboarding.source_preparation_id ||
            window.sessionStorage.getItem(`ownlayer:source-preparation:${projectId}`);
          if (preparationId) {
            const result = await getSourcePreparation(projectId, preparationId, controller.signal);
            if (!controller.signal.aborted) {
              setPreparation(result);
              window.sessionStorage.setItem(
                `ownlayer:source-preparation:${projectId}`,
                result.preparation_id,
              );
            }
          } else if (!controller.signal.aborted) setPreparation(null);
        } catch (cause) {
          if (
            !controller.signal.aborted &&
            !(cause instanceof ApiError && cause.status === 404) &&
            !isStaleRequest(cause)
          )
            setPreparationError(
              cause instanceof Error ? cause.message : "Source inspection status unavailable",
            );
        } finally {
          if (!controller.signal.aborted) setPreparationLoading(false);
        }
      })();
    });
    return () => controller.abort();
  }, [tab, projectId]);

  useEffect(() => {
    if (!projectId || !preparation || !["pending", "running"].includes(preparation.status)) return;
    const controller = new AbortController();
    const eventsUrl =
      preparation.events_url ??
      `/api/v1/projects/${encodeURIComponent(projectId)}/source-preparations/${encodeURIComponent(preparation.preparation_id)}/events`;
    void followEventStream<SourcePreparation>({
      signal: controller.signal,
      connect: (onEvent, lastEventId) =>
        streamSourcePreparationEvents(eventsUrl, controller.signal, onEvent, lastEventId),
      reconcile: (signal) => getSourcePreparation(projectId, preparation.preparation_id, signal),
      parseSnapshot: (event) => {
        if (event.type !== "source_preparation.snapshot" && event.type !== "source_preparation.terminal")
          return null;
        try {
          const value = JSON.parse(event.data) as SourcePreparation;
          return value.preparation_id === preparation.preparation_id ? value : null;
        } catch {
          return null;
        }
      },
      applySnapshot: setPreparation,
      isTerminal: (value) => !["pending", "running"].includes(value.status),
    }).catch((cause) => {
      if (!controller.signal.aborted && !isStaleRequest(cause))
        setPreparationError(cause instanceof Error ? cause.message : "Source inspection status unavailable");
    });
    return () => controller.abort();
  }, [projectId, preparation]);

  async function inspectSource() {
    const ref = sourceRef.trim() || repo?.default_branch || "";
    if (!project || !repo || !ref) return;
    setPreparationLoading(true);
    setPreparationError("");
    setError("");
    try {
      const result = await requestSourcePreparation(project.project_id, id, {
        ref,
        application_module: applicationModule.trim() || undefined,
        dependency_manifest_path: manifestPath.trim() || undefined,
      });
      setPreparation(result);
      window.sessionStorage.setItem(
        `ownlayer:source-preparation:${project.project_id}`,
        result.preparation_id,
      );
      setNotice("Source inspection requested.");
    } catch (cause) {
      setPreparationError(cause instanceof Error ? cause.message : "Could not inspect repository source");
    } finally {
      setPreparationLoading(false);
    }
  }

  async function prepareSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await inspectSource();
  }

  async function changeMember(member: Member, role?: "editor" | "viewer") {
    if (!project || mutationLock.current) return;
    if (
      !role &&
      !(await confirm({
        title: "Remove repository access?",
        description: "This user will no longer be able to access this repository through Ownlayer.",
        confirmLabel: "Remove access",
        tone: "danger",
      }))
    )
      return;
    mutationLock.current = true;
    const scope = activeScope.current;
    const generation = apiGeneration();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (role) await setRepositoryMember(project.project_id, id, member.user_id, role);
      else await removeRepositoryMember(project.project_id, id, member.user_id);
      if (scope !== activeScope.current || !isApiGenerationCurrent(generation)) return;
      setNotice(role ? "Repository role updated." : "Repository access removed.");
      await load();
    } catch (cause) {
      if (scope === activeScope.current && isApiGenerationCurrent(generation))
        setError(cause instanceof Error ? cause.message : "Repository access update failed");
    } finally {
      mutationLock.current = false;
      if (scope === activeScope.current) setBusy(false);
    }
  }

  async function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project || mutationLock.current) return;
    const userId = newUserId.trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
      setError("Enter a valid user ID in UUID format.");
      return;
    }
    mutationLock.current = true;
    const scope = activeScope.current;
    const generation = apiGeneration();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await setRepositoryMember(project.project_id, id, userId, newRole);
      if (scope !== activeScope.current || !isApiGenerationCurrent(generation)) return;
      setNewUserId("");
      setNotice("Repository access updated.");
      await load();
    } catch (cause) {
      if (scope === activeScope.current && isApiGenerationCurrent(generation))
        setError(cause instanceof Error ? cause.message : "Could not add repository access");
    } finally {
      mutationLock.current = false;
      if (scope === activeScope.current) setBusy(false);
    }
  }

  async function dispatch(workflow: Workflow) {
    if (!project || !repo || running === workflow.id) return;
    if (
      !(await confirm({
        title: `Run ${workflow.name}?`,
        description: `This requests a run on the ${repo.default_branch} branch.`,
        confirmLabel: "Run workflow",
      }))
    )
      return;
    const scope = activeScope.current;
    const generation = apiGeneration();
    setRunning(workflow.id);
    setError("");
    setNotice("");
    try {
      await dispatchWorkflow(project.project_id, id, workflow.id, repo.default_branch, {});
      if (scope === activeScope.current && isApiGenerationCurrent(generation))
        setNotice(`Run request accepted for ${workflow.name}. Provider status will appear in Delivery.`);
    } catch (cause) {
      if (scope === activeScope.current && isApiGenerationCurrent(generation))
        setError(cause instanceof Error ? cause.message : "Workflow dispatch failed");
    } finally {
      if (scope === activeScope.current) setRunning("");
    }
  }

  async function disconnectRepository() {
    if (!project || !repo || !canManageAccess || busy) return;
    if (
      !(await confirm({
        title: `Disconnect ${repo.slug}?`,
        description: "The repository will be removed from this project’s connected repositories.",
        confirmLabel: "Disconnect repository",
        tone: "danger",
      }))
    )
      return;
    setBusy(true);
    setError("");
    try {
      await disconnectProjectRepository(project.project_id, repo.id);
      router.push(`/dashboard/projects/${project.project_id}/repositories`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not disconnect repository");
    } finally {
      setBusy(false);
    }
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "workflows", label: "Workflows" },
    { id: "source", label: "Source inspection" },
    { id: "access", label: "Repository access" },
  ];
  const scopeLoading = loading || loadedScope !== `${projectId}:${id}`;
  const visibleRepo = loadedScope === `${projectId}:${id}` ? repo : null;
  const canDispatch = canManageAccess || visibleRepo?.capabilities?.can_dispatch_workflows === true;
  return (
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10 @container grid gap-4">
      {confirmationDialog}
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
      {!visibleRepo && scopeLoading ? (
        <p role="status">Loading repository…</p>
      ) : !visibleRepo ? (
        <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5">
          <p role="alert">{error || "Repository unavailable."}</p>
          <button className={buttonClassName("secondary")} onClick={() => void load()}>
            Retry
          </button>
        </section>
      ) : (
        <>
          <header className="mb-6 flex items-start justify-between gap-[18px] max-[740px]:flex-wrap [&>div>h1]:mb-[7px] [&>div>h1]:text-[29px] [&>div>h1]:font-semibold [&>div>h1]:leading-[35px] [&>div>p]:m-0 [&>div>p]:max-w-[660px] [&>div>p]:text-[13px] [&>div>p]:text-ownlayer-muted">
            <div>
              <h1>Inspect connected source</h1>
              <p>Review source preparation and confirm the application runtime.</p>
            </div>
          </header>
          <nav
            className="grid min-w-0 grid-cols-3 gap-3 @max-[700px]:hidden"
            aria-label="Project setup progress"
          >
            <Link
              href={`/dashboard/projects/${projectId}/integrations`}
              className="grid min-h-[62px] min-w-0 grid-cols-[30px_minmax(0,1fr)] items-center gap-x-[10px] gap-y-0.5 rounded-[9px] border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-ownlayer-success no-underline"
            >
              <span className="row-span-2 grid min-w-0 size-[30px] place-items-center rounded-full bg-ownlayer-success-subtle text-sm font-semibold text-ownlayer-success">
                ✓
              </span>
              <strong className="text-[13px] font-semibold leading-[18px] text-ownlayer-muted">
                Authorize GitHub
              </strong>
              <small className="text-[11px] leading-[15px]">Complete</small>
            </Link>
            <Link
              href={`/dashboard/projects/${projectId}/repositories`}
              className="grid min-h-[62px] min-w-0 grid-cols-[30px_minmax(0,1fr)] items-center gap-x-[10px] gap-y-0.5 rounded-[9px] border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-ownlayer-success no-underline"
            >
              <span className="row-span-2 grid min-w-0 size-[30px] place-items-center rounded-full bg-ownlayer-success-subtle text-sm font-semibold text-ownlayer-success">
                ✓
              </span>
              <strong className="text-[13px] font-semibold leading-[18px] text-ownlayer-muted">
                Select repository
              </strong>
              <small className="text-[11px] leading-[15px]">Complete</small>
            </Link>
            <div
              className="grid min-h-[62px] min-w-0 grid-cols-[30px_minmax(0,1fr)] items-center gap-x-[10px] gap-y-0.5 rounded-[9px] border border-ownlayer-border bg-ownlayer-info-subtle px-3 py-2 text-ownlayer-text"
              aria-current="step"
            >
              <span className="row-span-2 grid min-w-0 size-[30px] place-items-center rounded-full bg-ownlayer-brand-subtle text-sm font-semibold text-ownlayer-brand">
                3
              </span>
              <strong className="text-[13px] font-semibold leading-[18px]">Inspect source</strong>
              <small className="text-[11px] leading-[15px] text-ownlayer-muted">Current</small>
            </div>
          </nav>
          <section
            className="hidden @max-[700px]:grid gap-3 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-3.5"
            aria-label="Inspect source, step 3 of 3"
          >
            <header className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1">
              <strong className="text-xs">Inspect source</strong>
              <small className="text-[10px] text-ownlayer-muted">Step 3 of 3</small>
              <span className="col-start-2 row-span-2 row-start-1 self-center rounded-md bg-ownlayer-success-subtle px-2 py-1 text-[10px] text-ownlayer-success">
                In progress
              </span>
            </header>
            <div className="grid min-w-0 grid-cols-3 gap-[5px]" aria-hidden="true">
              <i className="h-1 rounded-full bg-ownlayer-brand" />
              <i className="h-1 rounded-full bg-ownlayer-brand" />
              <i className="h-1 rounded-full bg-ownlayer-brand" />
            </div>
          </section>
          <section
            id={`repository-panel-${tab}`}
            role={tab === "source" ? "region" : "tabpanel"}
            aria-label={tab === "source" ? "Source inspection" : undefined}
            aria-labelledby={tab === "source" ? undefined : `repository-tab-${tab}`}
          >
            {tab === "workflows" && (
              <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5">
                <header className="flex items-center justify-between gap-3 mb-[17px]">
                  <div>
                    <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
                      GITHUB ACTIONS
                    </div>
                    <h2 className="m-0">Repository workflows</h2>
                    <p className="m-0 mt-1 text-xs text-ownlayer-muted">
                      Dispatch runs on the repository’s default branch, or inspect runs in Delivery.
                    </p>
                  </div>
                  <Link
                    className={buttonClassName("secondary")}
                    href={`/dashboard/projects/${projectId}/delivery`}
                  >
                    Open delivery
                  </Link>
                </header>
                {loading ? (
                  <p role="status">Loading workflows…</p>
                ) : workflowError ? (
                  <p className={alertClassName("error")} role="alert">
                    {workflowError}{" "}
                    <button className={buttonClassName("secondary")} onClick={() => void load()}>
                      Retry
                    </button>
                  </p>
                ) : workflows.length ? (
                  <div className="w-full max-w-full overflow-x-auto overscroll-x-contain">
                    <table className="w-full border-collapse text-left whitespace-nowrap [&_th]:border-b [&_th]:border-ownlayer-border [&_th]:bg-ownlayer-surface [&_th]:px-[13px] [&_th]:py-[11px] [&_th]:text-[11px] [&_th]:font-[550] [&_th]:text-ownlayer-muted [&_td]:border-b [&_td]:border-ownlayer-border [&_td]:px-[13px] [&_td]:py-[11px] [&_td]:text-xs [&_tbody_tr:hover_td]:bg-ownlayer-surface-hover/65">
                      <thead>
                        <tr>
                          <th>Workflow</th>
                          <th>Provider state</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {workflows.map((workflow) => (
                          <tr key={workflow.id}>
                            <td>
                              <a href={workflow.html_url} target="_blank" rel="noreferrer">
                                {workflow.name} ↗
                              </a>
                            </td>
                            <td>
                              <StatusBadge
                                variant="resource"
                                status={workflow.state.toLowerCase() === "active" ? "succeeded" : "neutral"}
                              >
                                {workflow.state}
                              </StatusBadge>
                            </td>
                            <td>
                              {canDispatch ? (
                                <button
                                  className={buttonClassName("primary")}
                                  disabled={busy || !!running || workflow.state.toLowerCase() !== "active"}
                                  onClick={() => void dispatch(workflow)}
                                >
                                  {running === workflow.id ? "Requesting…" : "Run default branch"}
                                </button>
                              ) : (
                                <span className="field-hint">Editor access required to dispatch</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState>No workflows are available for this repository.</EmptyState>
                )}
              </section>
            )}
            {tab === "source" && (
              <RepositorySourceInspection
                projectId={projectId}
                repository={visibleRepo}
                preparation={preparation}
                preparationError={preparationError}
                preparationLoading={preparationLoading}
                sourceRef={sourceRef}
                applicationModule={applicationModule}
                manifestPath={manifestPath}
                onSourceRefChange={setSourceRef}
                onApplicationModuleChange={setApplicationModule}
                onManifestPathChange={setManifestPath}
                onInspect={() => void inspectSource()}
                onSubmit={(event) => void prepareSource(event)}
              />
            )}
            {tab === "access" && (
              <RepositoryAccessPanel
                members={members}
                loading={loading}
                canManageAccess={canManageAccess}
                busy={busy}
                newUserId={newUserId}
                newRole={newRole}
                onNewUserIdChange={setNewUserId}
                onNewRoleChange={setNewRole}
                onChangeMember={(member, role) => void changeMember(member, role)}
                onAddMember={(event) => void addMember(event)}
              />
            )}
          </section>
          <details
            className="rounded-lg border border-ownlayer-border bg-ownlayer-surface px-3 py-2.5 [&>summary]:cursor-pointer [&>summary]:text-xs [&>summary]:text-ownlayer-muted [&[open]>summary]:mb-2.5 [&>a]:mt-2 inline-block"
            open={tab !== "source"}
          >
            <summary>Repository workflows and access</summary>
            <div
              className="my-[18px] flex gap-5 overflow-x-auto border-b border-ownlayer-border"
              role="tablist"
              aria-label="Repository tools"
              onKeyDown={moveTabWithArrowKeys}
            >
              {tabs.map(({ id: tabId, label }) => (
                <button
                  key={tabId}
                  type="button"
                  role="tab"
                  id={`repository-tab-${tabId}`}
                  aria-selected={tab === tabId}
                  aria-controls={`repository-panel-${tabId}`}
                  tabIndex={tab === tabId ? 0 : -1}
                  className="shrink-0 border-0 border-b-2 border-b-transparent bg-transparent px-0 pt-2.5 pb-[11px] text-xs whitespace-nowrap text-ownlayer-muted aria-selected:border-b-ownlayer-brand aria-selected:text-ownlayer-text focus-visible:outline-offset-[-2px]"
                  onClick={() => setTab(tabId)}
                >
                  {label}
                </button>
              ))}
            </div>
            <a
              className="block text-[11px] text-ownlayer-muted"
              href={visibleRepo.web_url}
              target="_blank"
              rel="noreferrer"
            >
              Open repository in GitHub ↗
            </a>
            {canManageAccess && (
              <button
                className="mt-2 text-left text-[11px] text-ownlayer-muted hover:text-ownlayer-danger"
                type="button"
                disabled={busy}
                onClick={() => void disconnectRepository()}
              >
                Disconnect repository
              </button>
            )}
          </details>
        </>
      )}
    </div>
  );
}
