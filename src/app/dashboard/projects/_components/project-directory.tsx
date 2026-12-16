"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createOrganization, createOrganizationProject } from "@/lib/api/identity";
import { useWorkspace } from "@/providers/workspace-provider";
import styles from "./project-directory.module.css";

export function ProjectDirectory() {
  const { projects, organizations, principal, loading, error, refresh, rememberOrganization } =
    useWorkspace();
  const [organizationId, setOrganizationId] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [projectName, setProjectName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [creationStep, setCreationStep] = useState<"organization" | "project">("organization");
  const [createError, setCreateError] = useState("");
  const [search, setSearch] = useState("");
  const router = useRouter();
  async function chooseOrganization(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!organizationId) return;
    setCreating(true);
    setCreateError("");
    try {
      if (organizationId === "new") {
        if (!organizationName.trim()) {
          setCreateError("Enter an organization name.");
          return;
        }
        const created = await createOrganization(organizationName.trim());
        setOrganizationId(created.organization_id);
        rememberOrganization(created);
      }
      setCreationStep("project");
    } catch (cause) {
      setCreateError(cause instanceof Error ? cause.message : "Could not create organization");
      await refresh();
    } finally {
      setCreating(false);
    }
  }

  async function createProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!organizationId || organizationId === "new" || !projectName.trim()) return;
    setCreating(true);
    setCreateError("");
    try {
      const createdProject = await createOrganizationProject(organizationId, projectName.trim());
      await refresh();
      router.push(`/dashboard/projects/${createdProject.project_id}`);
    } catch (cause) {
      setCreateError(cause instanceof Error ? cause.message : "Could not create project");
      await refresh();
    } finally {
      setCreating(false);
    }
  }
  return (
    <div className={`content-wrap ${styles.directory}`}>
      <header className="page-heading">
        <div>
          <h1>Projects</h1>
          <p>Manage the projects in your workspace.</p>
        </div>
        <button
          className="primary-button"
          aria-expanded={createOpen}
          aria-controls={createOpen ? "project-create-form" : undefined}
          onClick={() => setCreateOpen((open) => !open)}
          disabled={loading}
        >
          {createOpen ? "Close project form" : "Create project"}
        </button>
      </header>
      {createOpen && (
        <form
          id="project-create-form"
          className={`panel ${styles.createPanel}`}
          aria-labelledby="project-create-heading"
          onSubmit={creationStep === "organization" ? chooseOrganization : createProject}
        >
          <div className="panel-heading">
            <div>
              <div className="eyebrow">SETUP / STEP {creationStep === "organization" ? "1" : "2"} OF 2</div>
              <h2 id="project-create-heading">
                {creationStep === "organization" ? "Create an organization" : "Create a project"}
              </h2>
              <p>
                {creationStep === "organization"
                  ? "An organization owns projects, members and infrastructure connections."
                  : "Start with a project name. Connect source code after the project is created."}
              </p>
            </div>
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setCreateOpen(false);
                setCreationStep("organization");
                setCreateError("");
              }}
            >
              Cancel
            </button>
          </div>
          {creationStep === "organization" ? (
            <>
              <label>
                Organization
                <select
                  aria-label="Organization for new project"
                  required
                  value={organizationId}
                  onChange={(event) => setOrganizationId(event.target.value)}
                >
                  <option value="">Choose an organization</option>
                  {organizations.map((organization) => (
                    <option key={organization.organization_id} value={organization.organization_id}>
                      {organization.name}
                    </option>
                  ))}
                  <option value="new">Create a new organization</option>
                </select>
              </label>
              {organizationId === "new" && (
                <label>
                  Organization name
                  <input
                    required
                    value={organizationName}
                    onChange={(event) => setOrganizationName(event.target.value)}
                  />
                </label>
              )}
            </>
          ) : (
            <>
              <label>
                Organization
                <input
                  value={
                    organizations.find((item) => item.organization_id === organizationId)?.name ??
                    organizationName
                  }
                  readOnly
                />
              </label>
              <label>
                Project name
                <input
                  required
                  maxLength={100}
                  value={projectName}
                  onChange={(event) => setProjectName(event.target.value)}
                />
              </label>
            </>
          )}
          {createError && (
            <p role="alert" className="alert error">
              {createError}
            </p>
          )}
          <div className={styles.formActions}>
            <button className="primary-button" disabled={creating || loading}>
              {creating
                ? creationStep === "organization"
                  ? "Creating organization…"
                  : "Creating project…"
                : creationStep === "organization"
                  ? organizationId === "new"
                    ? "Create organization"
                    : "Continue"
                  : "Create project"}
            </button>
            {creationStep === "project" && (
              <button
                type="button"
                className="secondary-button"
                disabled={creating}
                onClick={() => {
                  setCreationStep("organization");
                  setCreateError("");
                }}
              >
                Back
              </button>
            )}
          </div>
        </form>
      )}
      {loading && <p role="status">Loading projects…</p>}
      {error && (
        <p role="alert" className="alert error">
          {error} <button onClick={() => void refresh()}>Retry</button>
        </p>
      )}
      <div className={styles.directoryToolbar}>
        <label className={styles.searchLabel}>
          <input
            type="search"
            aria-label="Search projects"
            placeholder="Search projects…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <span className={styles.projectCount}>
          {
            projects.filter((project) => project.name.toLowerCase().includes(search.trim().toLowerCase()))
              .length
          }{" "}
          projects
        </span>
      </div>
      {!loading && !error && !projects.length && (
        <div className={`panel ${styles.emptyCard}`}>
          <h2>No projects yet</h2>
          <p>Create a project to connect a repository and configure customer-owned infrastructure.</p>
        </div>
      )}
      <div className={styles.projectGrid}>
        {projects
          .filter((project) => project.name.toLowerCase().includes(search.trim().toLowerCase()))
          .map((project) => {
            const membership = principal?.memberships.find((item) => item.project_id === project.project_id);
            return (
              <article className={`panel ${styles.projectCard}`} key={project.project_id}>
                <span className={styles.projectIcon} aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <rect x="3" y="3" width="8" height="8" rx="1" />
                    <rect x="13" y="3" width="8" height="8" rx="1" />
                    <rect x="3" y="13" width="8" height="8" rx="1" />
                    <rect x="13" y="13" width="8" height="8" rx="1" />
                  </svg>
                </span>
                <Link className={styles.projectLink} href={`/dashboard/projects/${project.project_id}`}>
                  <h2>{project.name}</h2>
                  <small>
                    {organizations.find((org) => org.organization_id === project.organization_id)?.name ??
                      "Workspace"}
                  </small>
                </Link>
                <div className={styles.projectMeta}>
                  <span>
                    {project.environments.length} environment{project.environments.length === 1 ? "" : "s"}
                  </span>
                  <span>{membership?.role ?? "Member"}</span>
                </div>
                <Link className={styles.openProject} href={`/dashboard/projects/${project.project_id}`}>
                  Open project <span aria-hidden="true">→</span>
                </Link>
              </article>
            );
          })}
      </div>
    </div>
  );
}
