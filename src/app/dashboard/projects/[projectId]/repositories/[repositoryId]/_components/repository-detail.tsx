"use client";
import { moveTabWithArrowKeys } from "@/components/ui/tab-keyboard";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import { dispatchWorkflow, listWorkflows } from "@/lib/api/delivery";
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
type Member = RepositoryMember;
type Tab = "workflows" | "source" | "access";

export function RepositoryDetail({ id }: { id: string }) {
  const { project, principal } = useWorkspace();
  const router = useRouter();
  const projectId = project?.project_id ?? "";
  const projectRole = principal?.memberships.find((membership) => membership.project_id === projectId)?.role;
  const canManageAccess = projectRole === "admin";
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
    const timer = window.setTimeout(() => {
      void getSourcePreparation(projectId, preparation.preparation_id, controller.signal)
        .then((value) => {
          if (!controller.signal.aborted) setPreparation(value);
        })
        .catch((cause) => {
          if (!controller.signal.aborted && !isStaleRequest(cause))
            setPreparationError(
              cause instanceof Error ? cause.message : "Source inspection status unavailable",
            );
        });
    }, 2500);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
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
    if (!role && !window.confirm("Remove this user’s repository access?")) return;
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
    if (
      !project ||
      !repo ||
      running === workflow.id ||
      !window.confirm(`Run ${workflow.name} on ${repo.default_branch}?`)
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
    if (!window.confirm(`Disconnect ${repo.slug} from this project?`)) return;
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
    <div className="content-wrap @container grid gap-4">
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
      {!visibleRepo && scopeLoading ? (
        <p role="status">Loading repository…</p>
      ) : !visibleRepo ? (
        <section className="panel">
          <p role="alert">{error || "Repository unavailable."}</p>
          <button className="secondary-button" onClick={() => void load()}>
            Retry
          </button>
        </section>
      ) : (
        <>
          <header className="page-heading">
            <div>
              <h1>Inspect connected source</h1>
              <p>Review source preparation and confirm the application runtime.</p>
            </div>
          </header>
          <nav className="grid grid-cols-3 gap-3 @max-[700px]:hidden" aria-label="Project setup progress">
            <Link
              href={`/dashboard/projects/${projectId}/integrations`}
              className="grid min-h-[62px] min-w-0 grid-cols-[30px_minmax(0,1fr)] items-center gap-x-[10px] gap-y-0.5 rounded-[9px] border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-ownlayer-success no-underline"
            >
              <span className="row-span-2 grid size-[30px] place-items-center rounded-full bg-ownlayer-success-subtle text-sm font-semibold text-ownlayer-success">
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
              <span className="row-span-2 grid size-[30px] place-items-center rounded-full bg-ownlayer-success-subtle text-sm font-semibold text-ownlayer-success">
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
              <span className="row-span-2 grid size-[30px] place-items-center rounded-full bg-ownlayer-brand-subtle text-sm font-semibold text-ownlayer-brand">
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
            <header className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1">
              <strong className="text-xs">Inspect source</strong>
              <small className="text-[10px] text-ownlayer-muted">Step 3 of 3</small>
              <span className="col-start-2 row-span-2 row-start-1 self-center rounded-md bg-ownlayer-success-subtle px-2 py-1 text-[10px] text-ownlayer-success">
                In progress
              </span>
            </header>
            <div className="grid grid-cols-3 gap-[5px]" aria-hidden="true">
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
              <section className="panel">
                <header className="panel-heading">
                  <div>
                    <div className="eyebrow">GITHUB ACTIONS</div>
                    <h2>Repository workflows</h2>
                    <p>Dispatch runs on the repository’s default branch, or inspect runs in Delivery.</p>
                  </div>
                  <Link className="secondary-button" href={`/dashboard/projects/${projectId}/delivery`}>
                    Open delivery
                  </Link>
                </header>
                {loading ? (
                  <p role="status">Loading workflows…</p>
                ) : workflowError ? (
                  <p className="alert error" role="alert">
                    {workflowError}{" "}
                    <button className="secondary-button" onClick={() => void load()}>
                      Retry
                    </button>
                  </p>
                ) : workflows.length ? (
                  <div className="table-scroll">
                    <table>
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
                              <span
                                className={`status ${workflow.state.toLowerCase() === "active" ? "status-green" : "status-neutral"}`}
                              >
                                {workflow.state}
                              </span>
                            </td>
                            <td>
                              {canDispatch ? (
                                <button
                                  className="primary-button"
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
                  <p className="empty-state">No workflows are available for this repository.</p>
                )}
              </section>
            )}
            {tab === "source" && (
              <div className="grid grid-cols-[minmax(0,2.045fr)_minmax(250px,1fr)] items-start gap-6 max-[1100px]:grid-cols-1">
                <section className="panel min-w-0 p-6">
                  <header className="mb-0 flex flex-col items-start gap-1.5">
                    <div>
                      <h2>Detected configuration</h2>
                      <p>Review the source inspection before configuring a service.</p>
                    </div>
                  </header>
                  {preparation?.inspection && (
                    <span className="mt-3 inline-flex h-8 w-[184px] items-center rounded-md bg-ownlayer-success-subtle px-2 text-xs text-ownlayer-success">
                      ✓ Inspection complete
                    </span>
                  )}
                  {preparationError && (
                    <p className="alert error" role="alert">
                      {preparationError}
                    </p>
                  )}
                  {preparationLoading && !preparation ? (
                    <p role="status">Loading source inspection…</p>
                  ) : null}
                  {preparation?.inspection ? (
                    <>
                      <dl className="my-4 grid grid-cols-2 gap-4 max-[460px]:grid-cols-1 [&>div]:min-h-20 [&>div]:min-w-0 [&>div]:rounded-xl [&>div]:border [&>div]:border-ownlayer-border [&>div]:bg-ownlayer-surface-subtle [&>div]:p-[14px] [&_dt]:text-xs [&_dt]:text-ownlayer-muted [&_dd]:mt-1.5 [&_dd]:[overflow-wrap:anywhere] [&_dd]:text-sm">
                        <div>
                          <dt>Repository</dt>
                          <dd>{visibleRepo.slug}</dd>
                        </div>
                        <div>
                          <dt>Revision</dt>
                          <dd>
                            {visibleRepo.default_branch} · {preparation.inspection.commit_sha.slice(0, 7)}
                          </dd>
                        </div>
                        <div>
                          <dt>Framework</dt>
                          <dd>
                            {preparation.inspection.detected_frameworks.join(", ") ||
                              preparation.inspection.application_type}
                          </dd>
                        </div>
                        <div>
                          <dt>Manifest</dt>
                          <dd>{preparation.inspection.dependency_manifest_paths[0] ?? "Not detected"}</dd>
                        </div>
                        <div>
                          <dt>Application module</dt>
                          <dd>{preparation.inspection.application_module ?? "Not detected"}</dd>
                        </div>
                        <div>
                          <dt>Dockerfile</dt>
                          <dd>
                            {preparation.inspection.dockerfile_paths[0]
                              ? `Detected · ${preparation.inspection.dockerfile_paths[0]}`
                              : "Not detected"}
                          </dd>
                        </div>
                      </dl>
                      {preparation.inspection.warnings.length ? (
                        <div className="notice">
                          <strong>Inspection warnings</strong>
                          <ul>
                            {preparation.inspection.warnings.map((warning) => (
                              <li key={warning}>{warning}</li>
                            ))}
                          </ul>
                        </div>
                      ) : (
                        <div className="mb-[14px] rounded-lg bg-ownlayer-info-subtle p-3 [&>strong]:text-[11px] [&>strong]:text-ownlayer-info [&>p]:mt-[5px] [&>p]:text-[11px] [&>p]:leading-[1.4]">
                          <strong>Review source before generating configuration</strong>
                          <p className="mb-0">
                            Keep the existing Dockerfile. Enter missing values explicitly if inspection is
                            ambiguous.
                          </p>
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2 max-[700px]:grid max-[700px]:grid-cols-1">
                        <Link
                          className="primary-button h-11 w-[198px] max-[700px]:w-[min(198px,100%)]"
                          href={`/dashboard/projects/${projectId}/services`}
                        >
                          Configure service
                        </Link>
                        <button
                          className="secondary-button h-11 w-[132px] max-[700px]:w-full"
                          disabled={preparationLoading || ["pending", "running"].includes(preparation.status)}
                          onClick={() => void inspectSource()}
                        >
                          {preparationLoading ? "Inspecting…" : "Inspect again"}
                        </button>
                      </div>
                      <details className="mt-[14px] border-t border-ownlayer-border pt-3 [&>summary]:cursor-pointer [&>summary]:text-xs [&>summary]:text-ownlayer-muted [&[open]>summary]:mb-3">
                        <summary>Inspect a custom revision</summary>
                        <form className="request-form" onSubmit={prepareSource}>
                          <label>
                            Git reference
                            <input
                              required
                              maxLength={255}
                              value={sourceRef || visibleRepo.default_branch}
                              onChange={(event) => setSourceRef(event.target.value)}
                            />
                          </label>
                          <label>
                            Application entry point{" "}
                            <span className="field-hint">
                              Optional. Use module:app if detection is ambiguous.
                            </span>
                            <input
                              maxLength={255}
                              placeholder="app.main:app"
                              value={applicationModule}
                              onChange={(event) => setApplicationModule(event.target.value)}
                            />
                          </label>
                          <label>
                            Dependency manifest path{" "}
                            <span className="field-hint">Optional repository-relative path.</span>
                            <input
                              maxLength={255}
                              placeholder="pyproject.toml"
                              value={manifestPath}
                              onChange={(event) => setManifestPath(event.target.value)}
                            />
                          </label>
                          <button
                            className="secondary-button"
                            disabled={
                              preparationLoading || ["pending", "running"].includes(preparation.status)
                            }
                          >
                            {preparationLoading ? "Inspecting…" : "Inspect source revision"}
                          </button>
                        </form>
                      </details>
                    </>
                  ) : (
                    <form className="request-form" onSubmit={prepareSource}>
                      <p>
                        Inspect a revision for frameworks, manifests, Dockerfiles and delivery configuration.
                        Source files remain in your repository.
                      </p>
                      <label>
                        Git reference
                        <input
                          required
                          maxLength={255}
                          value={sourceRef || visibleRepo.default_branch}
                          onChange={(event) => setSourceRef(event.target.value)}
                        />
                      </label>
                      <label>
                        Application entry point{" "}
                        <span className="field-hint">
                          Optional. Use module:app if detection is ambiguous.
                        </span>
                        <input
                          maxLength={255}
                          placeholder="app.main:app"
                          value={applicationModule}
                          onChange={(event) => setApplicationModule(event.target.value)}
                        />
                      </label>
                      <label>
                        Dependency manifest path{" "}
                        <span className="field-hint">Optional repository-relative path.</span>
                        <input
                          maxLength={255}
                          placeholder="pyproject.toml"
                          value={manifestPath}
                          onChange={(event) => setManifestPath(event.target.value)}
                        />
                      </label>
                      <button
                        className="primary-button"
                        disabled={
                          preparationLoading || ["pending", "running"].includes(preparation?.status ?? "")
                        }
                      >
                        {preparationLoading ? "Inspecting…" : "Inspect source revision"}
                      </button>
                    </form>
                  )}
                </section>
                <aside className="min-w-0 rounded-xl border border-ownlayer-border bg-ownlayer-surface p-6 [&>h2]:m-0 [&>h2]:text-lg [&>p]:mt-1.5 [&>p]:text-[13px] [&>p]:leading-[1.45] [&>p]:text-ownlayer-muted [&>dl]:mt-[14px] [&>dl]:grid [&>dl]:gap-3 [&>dl>div]:border-t [&>dl>div]:border-ownlayer-border [&>dl>div]:pt-[10px] [&_dt]:text-xs [&_dt]:text-ownlayer-muted [&_dd]:mt-1 [&_dd]:[overflow-wrap:anywhere] [&_dd]:text-sm">
                  <h2>Source preparation</h2>
                  <p className="mb-0">The inspection result belongs to a repository revision.</p>
                  <dl className="mb-0">
                    <div>
                      <dt>Revision</dt>
                      <dd>{preparation?.inspection?.commit_sha.slice(0, 7) ?? visibleRepo.default_branch}</dd>
                    </div>
                    <div>
                      <dt>State</dt>
                      <dd>
                        {preparation?.status === "succeeded"
                          ? "Completed"
                          : (preparation?.status ?? "Not inspected")}
                      </dd>
                    </div>
                    <div>
                      <dt>Next step</dt>
                      <dd>Configure service</dd>
                    </div>
                  </dl>
                </aside>
              </div>
            )}
            {tab === "access" && (
              <section className="panel">
                <header className="panel-heading">
                  <div>
                    <div className="eyebrow">REPOSITORY PERMISSIONS</div>
                    <h2>Repository members</h2>
                    <p>Repository membership is independent of project membership.</p>
                  </div>
                </header>
                {!canManageAccess ? (
                  <p className="field-hint" role="note">
                    Only project administrators can manage repository members.
                  </p>
                ) : (
                  <>
                    {loading ? (
                      <p role="status">Loading repository access…</p>
                    ) : members.length ? (
                      <div className="table-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>User ID</th>
                              <th>Role</th>
                              <th>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {members.map((member) => (
                              <tr key={member.user_id}>
                                <td className="mono">{member.user_id}</td>
                                <td>
                                  <span className="tag">{member.role}</span>
                                </td>
                                <td className="repo-member-actions">
                                  <select
                                    aria-label={`Role for ${member.user_id}`}
                                    disabled={busy}
                                    value={member.role}
                                    onChange={(event) =>
                                      void changeMember(member, event.target.value as "editor" | "viewer")
                                    }
                                  >
                                    <option value="editor">Editor</option>
                                    <option value="viewer">Viewer</option>
                                  </select>
                                  <button
                                    className="secondary-button"
                                    disabled={busy}
                                    onClick={() => void changeMember(member)}
                                  >
                                    Remove access
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="empty-state">No explicit repository members are listed.</p>
                    )}
                    <form className="request-form" onSubmit={addMember}>
                      <h3>Grant repository access</h3>
                      <p className="field-hint">
                        Enter an existing account&apos;s user ID. Name search and email invitations are
                        unavailable here.
                      </p>
                      <label>
                        User ID
                        <input
                          autoComplete="off"
                          value={newUserId}
                          onChange={(event) => setNewUserId(event.target.value)}
                          placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                          required
                        />
                      </label>
                      <label>
                        Repository role
                        <select
                          value={newRole}
                          onChange={(event) => setNewRole(event.target.value as "editor" | "viewer")}
                        >
                          <option value="viewer">Viewer</option>
                          <option value="editor">Editor</option>
                        </select>
                      </label>
                      <button className="primary-button" disabled={busy}>
                        Grant access
                      </button>
                    </form>
                  </>
                )}
              </section>
            )}
          </section>
          <details
            className="rounded-lg border border-ownlayer-border bg-ownlayer-surface px-3 py-2.5 [&>summary]:cursor-pointer [&>summary]:text-xs [&>summary]:text-ownlayer-muted [&[open]>summary]:mb-2.5 [&>a]:mt-2 inline-block"
            open={tab !== "source"}
          >
            <summary>Repository workflows and access</summary>
            <div
              className="tabs"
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
                  className={tab === tabId ? "active" : ""}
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
