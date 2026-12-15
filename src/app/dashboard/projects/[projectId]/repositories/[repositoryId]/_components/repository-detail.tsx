"use client";
import { moveTabWithArrowKeys } from "@/components/ui/tab-keyboard";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import { dispatchWorkflow, listWorkflows } from "@/lib/api/delivery";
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

const formatSourceSize = (bytes: number) =>
  bytes >= 1024 ** 2 ? `${(bytes / 1024 ** 2).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;

function SourcePathList({ title, paths }: { title: string; paths: string[] }) {
  return (
    <dl className="detail-facts">
      <div>
        <dt>{title}</dt>
        <dd>
          {paths.length ? (
            <ul>
              {paths.map((path) => (
                <li className="mono" key={path}>
                  {path}
                </li>
              ))}
            </ul>
          ) : (
            "None detected"
          )}
        </dd>
      </div>
    </dl>
  );
}

export function RepositoryDetail({ id }: { id: string }) {
  const { project, principal } = useWorkspace();
  const projectId = project?.project_id ?? "";
  const projectRole = principal?.memberships.find((membership) => membership.project_id === projectId)?.role;
  const canManageAccess = projectRole === "admin";
  const [repo, setRepo] = useState<Repository | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [tab, setTab] = useState<Tab>("workflows");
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

  async function prepareSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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

  const tabs: { id: Tab; label: string }[] = [
    { id: "workflows", label: "Workflows" },
    { id: "source", label: "Source inspection" },
    { id: "access", label: "Repository access" },
  ];
  const scopeLoading = loading || loadedScope !== `${projectId}:${id}`;
  const visibleRepo = loadedScope === `${projectId}:${id}` ? repo : null;
  const canDispatch = canManageAccess || visibleRepo?.capabilities?.can_dispatch_workflows === true;
  return (
    <div className="content-wrap">
      <p>
        <Link href={`/dashboard/projects/${projectId}/repositories`}>← Repositories</Link>
      </p>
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
              <div className="eyebrow">{visibleRepo.provider} / REPOSITORY</div>
              <h1>{visibleRepo.slug}</h1>
              <p>
                Connected repository · default branch{" "}
                <span className="mono">{visibleRepo.default_branch}</span>
              </p>
            </div>
            <div className="actions">
              <a className="secondary-button" href={visibleRepo.web_url} target="_blank" rel="noreferrer">
                Open provider ↗
              </a>
            </div>
          </header>
          <div className="repo-summary panel">
            <span>
              <small>PROVIDER</small>
              <strong>{visibleRepo.provider}</strong>
            </span>
            <span>
              <small>DEFAULT BRANCH</small>
              <strong className="mono">{visibleRepo.default_branch}</strong>
            </span>
            <span>
              <small>ACCESS MODEL</small>
              <strong>Repository-specific</strong>
            </span>
          </div>
          <div
            className="tabs"
            role="tablist"
            aria-label="Repository sections"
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
          <section id={`repository-panel-${tab}`} role="tabpanel" aria-labelledby={`repository-tab-${tab}`}>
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
              <section className="panel">
                <header className="panel-heading">
                  <div>
                    <div className="eyebrow">SOURCE PREPARATION</div>
                    <h2>Inspect repository source</h2>
                    <p>
                      Inspect a revision for application framework, manifests, Dockerfiles and existing
                      delivery configuration. Source files remain in your repository.
                    </p>
                  </div>
                  {preparation && <span className="tag">{preparation.status}</span>}
                </header>
                {preparationError && (
                  <p className="alert error" role="alert">
                    {preparationError}
                  </p>
                )}
                {preparationLoading && !preparation ? <p role="status">Loading source inspection…</p> : null}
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
                    <span className="field-hint">Optional. Use module:app if detection is ambiguous.</span>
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
                {preparation && (
                  <>
                    <p className="field-hint">
                      Preparation ID <span className="mono">{preparation.preparation_id}</span>
                    </p>
                    <p role="status">
                      {preparation.status === "succeeded"
                        ? "Inspection complete"
                        : preparation.status === "failed"
                          ? `Inspection failed${preparation.failure_code ? ` · ${preparation.failure_code}` : ""}`
                          : preparation.status === "cancelled"
                            ? "Inspection cancelled"
                            : "Inspection is running"}{" "}
                      · ref <span className="mono">{preparation.requested_ref}</span>
                    </p>
                    {preparation.inspection && (
                      <>
                        <dl className="detail-facts">
                          <div>
                            <dt>Revision</dt>
                            <dd className="mono">{preparation.inspection.commit_sha.slice(0, 12)}</dd>
                          </div>
                          <div>
                            <dt>Application</dt>
                            <dd>
                              {preparation.inspection.application_type}
                              {preparation.inspection.detected_frameworks.length
                                ? ` · ${preparation.inspection.detected_frameworks.join(", ")}`
                                : ""}
                            </dd>
                          </div>
                          <div>
                            <dt>Archive size</dt>
                            <dd>{formatSourceSize(preparation.inspection.expanded_size_bytes)}</dd>
                          </div>
                        </dl>
                        <SourcePathList title="Dockerfiles" paths={preparation.inspection.dockerfile_paths} />
                        <SourcePathList
                          title="Dependency manifests"
                          paths={preparation.inspection.dependency_manifest_paths}
                        />
                        <SourcePathList
                          title="Existing CI workflows"
                          paths={preparation.inspection.ci_workflow_paths}
                        />
                        <SourcePathList
                          title="Deployment configuration"
                          paths={preparation.inspection.deployment_configuration_paths}
                        />
                        {preparation.inspection.warnings.length > 0 && (
                          <div className="notice">
                            <strong>Inspection warnings</strong>
                            <ul>
                              {preparation.inspection.warnings.map((warning, index) => (
                                <li key={`${index}-${warning}`}>{warning}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}
              </section>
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
        </>
      )}
    </div>
  );
}
