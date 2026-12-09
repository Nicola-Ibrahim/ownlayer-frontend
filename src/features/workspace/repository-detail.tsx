"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { api } from "@/lib/api/client";
import { useWorkspace } from "./session";

type Repository = { id: string; slug: string; web_url: string; default_branch: string; provider: string };
type Member = { user_id: string; role: "editor" | "viewer" };
type Workflow = { id: string; name: string; state: string; html_url: string };
type Tab = "workflows" | "access";

export function RepositoryDetail({ id }: { id: string }) {
  const { project } = useWorkspace();
  const [repo, setRepo] = useState<Repository | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [tab, setTab] = useState<Tab>("workflows");
  const [loading, setLoading] = useState(true);
  const [workflowError, setWorkflowError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [running, setRunning] = useState("");
  const [newUserId, setNewUserId] = useState("");
  const [newRole, setNewRole] = useState<"editor" | "viewer">("viewer");
  function moveTab(event: KeyboardEvent<HTMLDivElement>) {
    const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=tab]"));
    const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!delta || current < 0) return;
    event.preventDefault();
    const next = tabs[(current + delta + tabs.length) % tabs.length];
    next.focus(); next.click();
  }

  const load = useCallback(async () => {
    if (!project) return;
    setLoading(true); setError(""); setWorkflowError("");
    const base = `projects/${project.project_id}/repositories/${id}`;
    const [repositoryResult, membersResult, workflowsResult] = await Promise.allSettled([
      api<Repository>(base), api<Member[]>(`${base}/members`), api<Workflow[]>(`${base}/workflows`),
    ]);
    if (repositoryResult.status === "fulfilled") setRepo(repositoryResult.value);
    else setError(repositoryResult.reason instanceof Error ? repositoryResult.reason.message : "Unable to load repository");
    if (membersResult.status === "fulfilled") setMembers(membersResult.value);
    else setError(membersResult.reason instanceof Error ? membersResult.reason.message : "Unable to load repository access");
    if (workflowsResult.status === "fulfilled") setWorkflows(workflowsResult.value);
    else setWorkflowError(workflowsResult.reason instanceof Error ? workflowsResult.reason.message : "Unable to load repository workflows");
    setLoading(false);
  }, [project?.project_id, id]);

  useEffect(() => { void load(); }, [load]);

  async function changeMember(member: Member, role?: "editor" | "viewer") {
    if (!project) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const path = `projects/${project.project_id}/repositories/${id}/members/${encodeURIComponent(member.user_id)}`;
      if (role) await api(path, { method: "PUT", body: JSON.stringify({ role }) });
      else if (window.confirm("Remove this user’s repository access?")) await api(path, { method: "DELETE" });
      else return;
      setNotice(role ? "Repository role updated." : "Repository access removed.");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Repository access update failed"); }
    finally { setBusy(false); }
  }

  async function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project) return;
    const userId = newUserId.trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) { setError("Enter a valid user ID in UUID format."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      await api(`projects/${project.project_id}/repositories/${id}/members/${userId}`, { method: "PUT", body: JSON.stringify({ role: newRole }) });
      setNewUserId(""); setNotice("Repository access updated."); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not add repository access"); }
    finally { setBusy(false); }
  }

  async function dispatch(workflow: Workflow) {
    if (!project || !repo || !window.confirm(`Run ${workflow.name} on ${repo.default_branch}?`)) return;
    setRunning(workflow.id); setError(""); setNotice("");
    try {
      await api(`projects/${project.project_id}/repositories/${id}/workflows/${workflow.id}/dispatch`, { method: "POST", body: JSON.stringify({ branch: repo.default_branch, inputs: {} }) });
      setNotice(`Run request accepted for ${workflow.name}. Provider status will appear in Delivery.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Workflow dispatch failed"); }
    finally { setRunning(""); }
  }

  const tabs: { id: Tab; label: string }[] = [{ id: "workflows", label: "Workflows" }, { id: "access", label: "Repository access" }];
  const projectId = project?.project_id ?? "";
  return <div className="content-wrap">
    <p><Link href={`/dashboard/projects/${projectId}/repositories`}>← Repositories</Link></p>
    {error && <p className="alert error" role="alert">{error}</p>}{notice && <p className="alert success" role="status">{notice}</p>}
    {!repo && loading ? <p role="status">Loading repository…</p> : !repo ? <section className="panel"><p role="alert">{error || "Repository unavailable."}</p><button className="secondary-button" onClick={() => void load()}>Retry</button></section> : <>
      <header className="page-heading"><div><div className="eyebrow">{repo.provider} / REPOSITORY</div><h1>{repo.slug}</h1><p>Connected repository · default branch <span className="mono">{repo.default_branch}</span></p></div><div className="actions"><a className="secondary-button" href={repo.web_url} target="_blank" rel="noreferrer">Open provider ↗</a></div></header>
      <div className="repo-summary panel"><span><small>PROVIDER</small><strong>{repo.provider}</strong></span><span><small>DEFAULT BRANCH</small><strong className="mono">{repo.default_branch}</strong></span><span><small>ACCESS MODEL</small><strong>Repository-specific</strong></span></div>
      <div className="tabs" role="tablist" aria-label="Repository sections" onKeyDown={moveTab}>{tabs.map(({ id: tabId, label }) => <button key={tabId} type="button" role="tab" id={`repository-tab-${tabId}`} aria-selected={tab === tabId} aria-controls={`repository-panel-${tabId}`} tabIndex={tab === tabId ? 0 : -1} className={tab === tabId ? "active" : ""} onClick={() => setTab(tabId)}>{label}</button>)}</div>
      <section id={`repository-panel-${tab}`} role="tabpanel" aria-labelledby={`repository-tab-${tab}`}>
        {tab === "workflows" && <section className="panel"><header className="panel-heading"><div><div className="eyebrow">GITHUB ACTIONS</div><h2>Repository workflows</h2><p>Dispatch runs on the repository’s default branch, or inspect runs in Delivery.</p></div><Link className="secondary-button" href={`/dashboard/projects/${projectId}/delivery`}>Open delivery</Link></header>
          {loading ? <p role="status">Loading workflows…</p> : workflowError ? <p className="alert error" role="alert">{workflowError} <button className="secondary-button" onClick={() => void load()}>Retry</button></p> : workflows.length ? <div className="table-scroll"><table><thead><tr><th>Workflow</th><th>Provider state</th><th>Actions</th></tr></thead><tbody>{workflows.map((workflow) => <tr key={workflow.id}><td><a href={workflow.html_url} target="_blank" rel="noreferrer">{workflow.name} ↗</a></td><td><span className={`status ${workflow.state.toLowerCase() === "active" ? "status-green" : "status-neutral"}`}>{workflow.state}</span></td><td><button className="primary-button" disabled={busy || !!running || workflow.state.toLowerCase() !== "active"} onClick={() => void dispatch(workflow)}>{running === workflow.id ? "Requesting…" : "Run default branch"}</button></td></tr>)}</tbody></table></div> : <p className="empty-state">No workflows are available for this repository.</p>}
        </section>}
        {tab === "access" && <section className="panel"><header className="panel-heading"><div><div className="eyebrow">REPOSITORY PERMISSIONS</div><h2>Repository members</h2><p>Repository membership is independent of project membership.</p></div></header>
          {loading ? <p role="status">Loading repository access…</p> : members.length ? <div className="table-scroll"><table><thead><tr><th>User ID</th><th>Role</th><th>Actions</th></tr></thead><tbody>{members.map((member) => <tr key={member.user_id}><td className="mono">{member.user_id}</td><td><span className="tag">{member.role}</span></td><td className="repo-member-actions"><select aria-label={`Role for ${member.user_id}`} disabled={busy} value={member.role} onChange={(event) => void changeMember(member, event.target.value as "editor" | "viewer")}><option value="editor">Editor</option><option value="viewer">Viewer</option></select><button className="secondary-button" disabled={busy} onClick={() => void changeMember(member)}>Remove access</button></td></tr>)}</tbody></table></div> : <p className="empty-state">No explicit repository members are listed.</p>}
          <form className="request-form" onSubmit={addMember}><h3>Grant repository access</h3><p className="field-hint">Enter an existing user ID. The backend does not currently provide user search or email invitations.</p><label>User ID<input autoComplete="off" value={newUserId} onChange={(event) => setNewUserId(event.target.value)} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" required /></label><label>Repository role<select value={newRole} onChange={(event) => setNewRole(event.target.value as "editor" | "viewer")}><option value="viewer">Viewer</option><option value="editor">Editor</option></select></label><button className="primary-button" disabled={busy}>Grant access</button></form>
        </section>}
      </section>
    </>}
  </div>;
}
