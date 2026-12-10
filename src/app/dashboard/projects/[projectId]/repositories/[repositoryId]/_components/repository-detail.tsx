"use client";
import { moveTabWithArrowKeys } from "@/components/ui/tab-keyboard";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { apiGeneration, isApiGenerationCurrent } from "@/lib/api/client";
import { dispatchWorkflow, listWorkflows } from "@/lib/api/delivery";
import {
  getRepository,
  listRepositoryMembers,
  removeRepositoryMember,
  setRepositoryMember,
  type RepositoryMember,
} from "@/lib/api/repositories";
import { useWorkspace } from "@/providers/workspace-provider";
import type { ProjectRepository as Repository, Workflow } from "@/lib/api/contracts";
type Member = RepositoryMember;
type Tab = "workflows" | "access";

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
                        Enter an existing user ID. The backend does not currently provide user search or email
                        invitations.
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
