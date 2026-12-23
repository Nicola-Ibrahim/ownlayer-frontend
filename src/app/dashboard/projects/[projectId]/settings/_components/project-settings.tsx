"use client";

import { alertClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import { moveTabWithArrowKeys } from "@/components/ui/tab-keyboard";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createProjectEnvironment, updateEnvironmentPolicy, updateProject } from "@/lib/api/projects";
import IdentityAdministration from "@/app/dashboard/_components/identity/administration";
import { OrganizationAccess } from "./organization-access";
import { useWorkspace } from "@/providers/workspace-provider";
import { useConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { hasProjectAdminAccess } from "@/lib/project-access";

type SettingsTab = "general" | "environments" | "members";

export function ProjectSettings({ initialTab = "general" }: { initialTab?: SettingsTab }) {
  const { confirm, confirmationDialog } = useConfirmationDialog();
  const router = useRouter();
  const { project, principal, organizations, refresh } = useWorkspace();
  const [draft, setDraft] = useState({ projectId: project?.project_id ?? "", name: project?.name ?? "" });
  const name = project?.project_id === draft.projectId ? draft.name : (project?.name ?? "");
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [environmentName, setEnvironmentName] = useState("");
  const [environmentLifetime, setEnvironmentLifetime] = useState<"ephemeral" | "persistent">("persistent");
  const [environmentMaximum, setEnvironmentMaximum] = useState("86400");
  const isAdmin = hasProjectAdminAccess(project, principal);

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
      !(await confirm({
        title:
          lifetime === "ephemeral" ? "Make this environment temporary?" : "Make this environment persistent?",
        description:
          lifetime === "ephemeral"
            ? "Its resources may be removed when the configured lifetime expires."
            : "Its resources will no longer expire automatically and may continue to incur cost.",
        confirmLabel: lifetime === "ephemeral" ? "Make temporary" : "Make persistent",
      }))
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
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10 grid content-start gap-[18px]">
      {confirmationDialog}
      <header className="flex items-start justify-between">
        <div>
          {activeTab === "members" && (
            <button
              className="mb-1 inline-block border-0 bg-transparent p-0 text-xs text-ownlayer-muted hover:text-ownlayer-brand"
              type="button"
              onClick={() => {
                setActiveTab("general");
                router.replace("?tab=general", { scroll: false });
              }}
            >
              ← General settings
            </button>
          )}
          <h1 className="mb-1 mt-2 text-[32px] leading-[44px] max-[740px]:text-[26px]">
            {activeTab === "members" ? "Members & access" : "Project settings"}
          </h1>
          <p className="text-[13px] text-ownlayer-muted">
            {activeTab === "members"
              ? "Organization ownership, project access and safe management handover."
              : `Manage configuration and access for ${project?.name ?? "this project"}.`}
          </p>
        </div>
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
        className={`grid min-w-0 items-start gap-5 max-[740px]:grid-cols-1 max-[740px]:gap-3 ${activeTab === "members" ? "grid-cols-1" : "grid-cols-[minmax(0,220px)_minmax(0,1fr)]"}`}
      >
        <div
          className={`grid min-w-0 content-start gap-1 ${activeTab === "members" ? "hidden" : ""} max-[740px]:grid-cols-3`}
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
              className={`min-h-[42px] rounded-[var(--radius-sm)] px-3 text-left text-[13px] transition-colors max-[740px]:px-2 max-[740px]:text-center ${activeTab === id ? "bg-ownlayer-surface-raised text-ownlayer-text" : "bg-transparent text-ownlayer-muted hover:bg-ownlayer-surface hover:text-ownlayer-text"}`}
              onClick={() => {
                setActiveTab(id);
                router.replace(`?tab=${id}`, { scroll: false });
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <section
          className="min-w-0"
          id={`settings-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`settings-tab-${activeTab}`}
        >
          {activeTab === "general" && (
            <form className="grid min-w-0 gap-[18px]" onSubmit={save}>
              <section className="grid min-w-0 w-full max-w-[860px] gap-0 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-5">
                <header className="mb-[17px] flex items-center justify-between gap-3">
                  <div>
                    <h2 className="mb-0 text-[17px] font-semibold">Project information</h2>
                    <p className="mt-1 text-xs text-ownlayer-muted">
                      Update the project name and review its workspace association.
                    </p>
                  </div>
                </header>
                {isAdmin ? (
                  <div className="mt-5 grid min-w-0 max-w-[500px] gap-7">
                    <label className="grid min-w-0 gap-1.5 text-xs">
                      Project name
                      <input
                        className="min-h-10 w-full rounded-[var(--radius-sm)] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 py-2 text-[13px] text-ownlayer-text"
                        required
                        maxLength={100}
                        value={name}
                        onChange={(event) =>
                          setDraft({ projectId: project?.project_id ?? "", name: event.target.value })
                        }
                      />
                    </label>
                    <label className="grid min-w-0 gap-1.5 text-xs">
                      Organization
                      <input
                        className="min-h-10 w-full rounded-[var(--radius-sm)] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 py-2 text-[13px] text-ownlayer-text read-only:opacity-80"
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
                <button
                  className={buttonClassName("primary", "w-[208px] min-w-0 justify-self-end")}
                  disabled={busy || name.trim() === project?.name}
                >
                  {busy ? "Saving…" : "Save changes"}
                </button>
              )}
            </form>
          )}
          {activeTab === "environments" && (
            <section className="grid min-w-0 max-w-[860px] gap-4 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-5">
              <header className="mb-[17px] flex items-center justify-between gap-3">
                <div>
                  <div className="mb-2 text-[10px] font-semibold tracking-[.08em] text-ownlayer-brand">
                    PROJECT CONFIGURATION
                  </div>
                  <h2 className="mb-0 text-[17px] font-semibold">Environments</h2>
                  <p className="mt-1 text-xs text-ownlayer-muted">
                    Keep persistent development and production environments separate from temporary preview
                    infrastructure.
                  </p>
                </div>
              </header>
              {project?.environments.length ? (
                <div className="w-full max-w-full overflow-x-auto overscroll-x-contain">
                  <table className="w-full border-collapse text-left whitespace-nowrap [&_th]:border-b [&_th]:border-ownlayer-border [&_th]:bg-ownlayer-surface [&_th]:px-[13px] [&_th]:py-[11px] [&_th]:text-[11px] [&_th]:font-[550] [&_th]:text-ownlayer-muted [&_td]:border-b [&_td]:border-ownlayer-border [&_td]:px-[13px] [&_td]:py-[11px] [&_td]:text-xs [&_tbody_tr:hover_td]:bg-ownlayer-surface-hover/65">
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
                                className={buttonClassName("secondary")}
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
                <p className="rounded-md border border-ownlayer-border bg-ownlayer-surface-subtle p-4 text-[13px] text-ownlayer-muted">
                  No environments are configured for this project.
                </p>
              )}
              {isAdmin && (
                <form
                  className="mt-2 grid min-w-0 max-w-[760px] grid-cols-2 gap-4 max-[740px]:grid-cols-1"
                  onSubmit={createEnvironment}
                >
                  <h3 className="col-span-full mb-0 text-sm font-semibold">Create an environment</h3>
                  <label className="grid min-w-0 gap-1.5 text-xs">
                    Environment name
                    <input
                      className="min-h-10 w-full rounded-[var(--radius-sm)] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 py-2 text-[13px] text-ownlayer-text"
                      required
                      pattern="[a-z][a-z0-9_-]{0,63}"
                      maxLength={64}
                      placeholder="development"
                      value={environmentName}
                      onChange={(event) => setEnvironmentName(event.target.value)}
                    />
                  </label>
                  <label className="grid min-w-0 gap-1.5 text-xs">
                    Lifetime
                    <select
                      className="min-h-10 w-full rounded-[var(--radius-sm)] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 py-2 text-[13px] text-ownlayer-text"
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
                    <label className="grid min-w-0 gap-1.5 text-xs">
                      Maximum lifetime
                      <select
                        className="min-h-10 w-full rounded-[var(--radius-sm)] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 py-2 text-[13px] text-ownlayer-text"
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
                  <button
                    className={buttonClassName("primary", "col-span-full w-fit min-w-[208px]")}
                    disabled={busy || !environmentName.trim()}
                  >
                    Create environment
                  </button>
                </form>
              )}
            </section>
          )}
          {activeTab === "members" && (
            <div className="grid min-w-0 gap-[14px]">
              <OrganizationAccess canManageProject={isAdmin} />
              {isAdmin && (
                <details className="rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4">
                  <summary className="cursor-pointer text-xs text-ownlayer-text">
                    Manage project members
                  </summary>
                  <p className="mt-3 text-[11px] text-ownlayer-muted">
                    Project membership is managed separately from organization membership.
                  </p>
                  {principal && (
                    <IdentityAdministration
                      key={`${principal.session_id}:${project?.project_id ?? "none"}`}
                      principal={principal}
                      project={project}
                      onSessionEnded={() => {
                        const next = `${window.location.pathname}${window.location.search}`;
                        window.location.assign(`/login?next=${encodeURIComponent(next)}`);
                      }}
                      onIdentityChanged={refresh}
                      section="members"
                    />
                  )}
                </details>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
