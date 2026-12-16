"use client";
import { moveTabWithArrowKeys } from "@/components/ui/tab-keyboard";

import { FormEvent, useState } from "react";
import { createProjectEnvironment, updateEnvironmentPolicy, updateProject } from "@/lib/api/projects";
import { AccountPage } from "@/app/dashboard/account/_components/account-page";
import { useWorkspace } from "@/providers/workspace-provider";
import styles from "./project-settings.module.css";

type SettingsTab = "general" | "environments" | "members";

export function ProjectSettings() {
  const { project, principal, organizations, refresh } = useWorkspace();
  const [draft, setDraft] = useState({ projectId: project?.project_id ?? "", name: project?.name ?? "" });
  const name = project?.project_id === draft.projectId ? draft.name : (project?.name ?? "");
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [environmentName, setEnvironmentName] = useState("");
  const [environmentLifetime, setEnvironmentLifetime] = useState<"ephemeral" | "persistent">("persistent");
  const [environmentMaximum, setEnvironmentMaximum] = useState("86400");
  const isAdmin =
    principal?.memberships.find((membership) => membership.project_id === project?.project_id)?.role ===
    "admin";

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!project || !name.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await updateProject(project.project_id, name.trim());
      setNotice("Project name updated.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update project");
    } finally {
      setBusy(false);
    }
  }

  async function createEnvironment(event: FormEvent) {
    event.preventDefault();
    if (!project || !environmentName.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await createProjectEnvironment(project.project_id, {
        name: environmentName.trim(),
        lifetime: environmentLifetime,
        maximum_lifetime_seconds: environmentLifetime === "ephemeral" ? Number(environmentMaximum) : null,
      });
      setEnvironmentName("");
      setNotice("Environment created.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create environment");
    } finally {
      setBusy(false);
    }
  }

  async function changeEnvironmentLifetime(environmentId: string, lifetime: "ephemeral" | "persistent") {
    if (!project) return;
    const currentEnvironment = project.environments.find((item) => item.id === environmentId);
    if (
      currentEnvironment?.lifetime !== lifetime &&
      !window.confirm(
        lifetime === "ephemeral"
          ? "Make this environment temporary? Its resources may be removed when the configured lifetime expires."
          : "Make this environment persistent? Its resources will no longer expire automatically and may continue to incur cost.",
      )
    )
      return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await updateEnvironmentPolicy(project.project_id, environmentId, {
        lifetime,
        maximum_lifetime_seconds:
          lifetime === "persistent" ? null : (currentEnvironment?.maximum_lifetime_seconds ?? 86400),
      });
      setNotice("Environment policy updated.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update environment policy");
    } finally {
      setBusy(false);
    }
  }

  const tabs: { id: SettingsTab; label: string }[] = [
    { id: "general", label: "General" },
    { id: "environments", label: "Environments" },
    { id: "members", label: "Members" },
  ];
  return (
    <div className={`content-wrap ${styles.settingsPage}`}>
      <header className="page-heading">
        <div>
          <h1>Project settings</h1>
          <p>Manage configuration and access for {project?.name ?? "this project"}.</p>
        </div>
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
      <div className={styles.settingsLayout}>
        <div
          className={styles.settingsTabs}
          role="tablist"
          aria-label="Project settings sections"
          onKeyDown={moveTabWithArrowKeys}
        >
          {tabs.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`settings-tab-${id}`}
              aria-selected={activeTab === id}
              aria-controls={`settings-panel-${id}`}
              tabIndex={activeTab === id ? 0 : -1}
              className={activeTab === id ? "active" : ""}
              onClick={() => setActiveTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <section
          className={styles.settingsPanel}
          id={`settings-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`settings-tab-${activeTab}`}
        >
          {activeTab === "general" && (
            <form className={styles.generalForm} onSubmit={save}>
              <section className="panel settings-panel">
                <header className="panel-heading">
                  <div>
                    <h2>Project information</h2>
                    <p>Update the project name and review its workspace association.</p>
                  </div>
                </header>
                {isAdmin ? (
                  <div className="request-form">
                    <label>
                      Project name
                      <input
                        required
                        maxLength={100}
                        value={name}
                        onChange={(event) =>
                          setDraft({ projectId: project?.project_id ?? "", name: event.target.value })
                        }
                      />
                    </label>
                    <label>
                      Organization
                      <input
                        value={
                          organizations.find(
                            (organization) => organization.organization_id === project?.organization_id,
                          )?.name ?? "Organization"
                        }
                        readOnly
                      />
                    </label>
                  </div>
                ) : (
                  <>
                    <p>
                      <strong>{project?.name}</strong>
                    </p>
                    <p>Organization</p>
                    <p className="field-hint">Only project administrators can change the project name.</p>
                  </>
                )}
              </section>
              {isAdmin && (
                <button className="primary-button" disabled={busy || name.trim() === project?.name}>
                  {busy ? "Saving…" : "Save changes"}
                </button>
              )}
            </form>
          )}
          {activeTab === "environments" && (
            <section className="panel settings-panel">
              <header className="panel-heading">
                <div>
                  <div className="eyebrow">PROJECT CONFIGURATION</div>
                  <h2>Environments</h2>
                  <p>
                    Keep persistent development and production environments separate from temporary preview
                    infrastructure.
                  </p>
                </div>
              </header>
              {project?.environments.length ? (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Environment</th>
                        <th>Lifetime</th>
                        <th>Endpoint</th>
                        {isAdmin && <th>Policy</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {project.environments.map((environment) => (
                        <tr key={environment.id}>
                          <td>{environment.name}</td>
                          <td>
                            {environment.lifetime === "persistent"
                              ? "Persistent"
                              : `Temporary · ${Math.floor((environment.maximum_lifetime_seconds ?? 86400) / 3600)}h max`}
                          </td>
                          <td>{environment.domain ?? "Not assigned"}</td>
                          {isAdmin && (
                            <td>
                              <button
                                className="secondary-button"
                                disabled={busy}
                                onClick={() =>
                                  void changeEnvironmentLifetime(
                                    environment.id,
                                    environment.lifetime === "persistent" ? "ephemeral" : "persistent",
                                  )
                                }
                              >
                                {environment.lifetime === "persistent" ? "Make temporary" : "Make persistent"}
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="empty-state">No environments are configured for this project.</p>
              )}
              {isAdmin && (
                <form className="request-form" onSubmit={createEnvironment}>
                  <h3>Create an environment</h3>
                  <label>
                    Environment name
                    <input
                      required
                      pattern="[a-z][a-z0-9_-]{0,63}"
                      maxLength={64}
                      placeholder="development"
                      value={environmentName}
                      onChange={(event) => setEnvironmentName(event.target.value)}
                    />
                  </label>
                  <label>
                    Lifetime
                    <select
                      value={environmentLifetime}
                      onChange={(event) =>
                        setEnvironmentLifetime(event.target.value as "ephemeral" | "persistent")
                      }
                    >
                      <option value="persistent">Persistent</option>
                      <option value="ephemeral">Temporary</option>
                    </select>
                  </label>
                  {environmentLifetime === "ephemeral" && (
                    <label>
                      Maximum lifetime
                      <select
                        value={environmentMaximum}
                        onChange={(event) => setEnvironmentMaximum(event.target.value)}
                      >
                        <option value="3600">1 hour</option>
                        <option value="86400">24 hours</option>
                        <option value="604800">7 days</option>
                        <option value="2592000">30 days</option>
                      </select>
                    </label>
                  )}
                  <button className="primary-button" disabled={busy || !environmentName.trim()}>
                    Create environment
                  </button>
                </form>
              )}
            </section>
          )}
          {activeTab === "members" && (
            <div className={styles.membersLayout}>
              <AccountPage members />
              {!isAdmin && (
                <section className={styles.permissionNotice} aria-labelledby="permission-required-heading">
                  <h2 id="permission-required-heading">Permission required</h2>
                  <p>
                    Ask a project administrator for access. Your current role is{" "}
                    {principal?.memberships.find(
                      (membership) => membership.project_id === project?.project_id,
                    )?.role ?? "viewer"}
                    .
                  </p>
                </section>
              )}
              <section className={`panel ${styles.handover}`} aria-labelledby="management-handover-heading">
                <h2 id="management-handover-heading">Management disconnection</h2>
                <p>
                  Revoking management access does not destroy your servers, repositories or persistent data.
                </p>
                <small>
                  Explicit confirmation is required for destructive actions; these actions remain governed by
                  the backend.
                </small>
              </section>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
