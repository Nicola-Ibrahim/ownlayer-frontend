"use client";

import { FormEvent, useEffect, useState, type KeyboardEvent } from "react";
import { api } from "@/lib/api/client";
import { AccountPage } from "@/features/identity/account-page";
import { useWorkspace } from "./session";

type SettingsTab = "general" | "environments" | "members";

export function ProjectSettings() {
  const { project, principal, refresh } = useWorkspace();
  const [name, setName] = useState(project?.name ?? "");
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const isAdmin = principal?.memberships.find((membership) => membership.project_id === project?.project_id)?.role === "admin";
  function moveTab(event: KeyboardEvent<HTMLDivElement>) {
    const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=tab]"));
    const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!delta || current < 0) return;
    event.preventDefault();
    const next = tabs[(current + delta + tabs.length) % tabs.length];
    next.focus(); next.click();
  }

  useEffect(() => { setName(project?.name ?? ""); }, [project?.project_id, project?.name]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!project || !name.trim()) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await api(`projects/${project.project_id}`, { method: "PUT", body: JSON.stringify({ name: name.trim() }) });
      setNotice("Project name updated.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update project");
    } finally { setBusy(false); }
  }

  const tabs: { id: SettingsTab; label: string }[] = [
    { id: "general", label: "General" }, { id: "environments", label: "Environments" }, { id: "members", label: "Members" },
  ];
  return <div className="content-wrap">
    <header className="page-heading"><div><div className="eyebrow">PROJECT ADMINISTRATION</div><h1>Project settings</h1><p>Manage project details, environments and membership.</p></div></header>
    <div className="tabs" role="tablist" aria-label="Project settings sections" onKeyDown={moveTab}>{tabs.map(({ id, label }) => <button key={id} type="button" role="tab" id={`settings-tab-${id}`} aria-selected={activeTab === id} aria-controls={`settings-panel-${id}`} tabIndex={activeTab === id ? 0 : -1} className={activeTab === id ? "active" : ""} onClick={() => setActiveTab(id)}>{label}</button>)}</div>
    {error && <p className="alert error" role="alert">{error}</p>}{notice && <p className="alert success" role="status">{notice}</p>}
    <section id={`settings-panel-${activeTab}`} role="tabpanel" aria-labelledby={`settings-tab-${activeTab}`}>
      {activeTab === "general" && <section className="panel settings-panel"><header className="panel-heading"><div><div className="eyebrow">PROJECT DETAILS</div><h2>Project information</h2></div></header>
        {isAdmin ? <form className="request-form" onSubmit={save}><label>Project name<input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} /></label><label>Owning team<input value={project?.owning_team_name ?? "Not specified"} readOnly /></label><button className="primary-button" disabled={busy || name.trim() === project?.name}>{busy ? "Saving…" : "Save changes"}</button></form> : <><p><strong>{project?.name}</strong></p><p>{project?.owning_team_name ?? "No owning team specified"}</p><p className="field-hint">Only project administrators can change the project name.</p></>}
      </section>}
      {activeTab === "environments" && <section className="panel settings-panel"><header className="panel-heading"><div><div className="eyebrow">PROJECT CONFIGURATION</div><h2>Environments</h2><p>Environment configuration is read only in the current backend contract.</p></div></header>
        {project?.environments.length ? <div className="table-scroll"><table><thead><tr><th>Environment</th><th>Identifier</th></tr></thead><tbody>{project.environments.map((environment) => <tr key={environment.id}><td>{environment.name}</td><td className="mono">{environment.id}</td></tr>)}</tbody></table></div> : <p className="empty-state">No environments are configured for this project.</p>}
      </section>}
      {activeTab === "members" && <AccountPage members />}
    </section>
  </div>;
}
