"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useWorkspace } from "@/providers/workspace-provider";

export function ProjectDirectory() {
  const { projects, principal, loading, error, refresh } = useWorkspace();
  const [query, setQuery] = useState("");
  const filtered = useMemo(
    () =>
      projects.filter((project) =>
        `${project.name} ${project.owning_team_name ?? ""}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [projects, query],
  );
  return (
    <div className="content-wrap project-directory">
      <header className="page-heading">
        <div>
          <div className="eyebrow">WORKSPACE</div>
          <h1>Your projects</h1>
          <p>Access the engineering workspaces assigned to your account.</p>
        </div>
      </header>
      <div className="toolbar">
        <input
          className="search"
          type="search"
          placeholder="Search projects…"
          aria-label="Search projects"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <small>
          {projects.length} accessible project{projects.length === 1 ? "" : "s"}
        </small>
      </div>
      {loading && <p role="status">Loading projects…</p>}
      {error && (
        <p role="alert" className="alert error">
          {error} <button onClick={() => void refresh()}>Retry</button>
        </p>
      )}
      {!loading && !error && !filtered.length && (
        <div className="empty-state">
          {projects.length
            ? "No projects match your search."
            : "No projects are assigned to your account yet."}
        </div>
      )}
      <div className="grid cols3 project-grid">
        {filtered.map((project) => {
          const membership = principal?.memberships.find((item) => item.project_id === project.project_id);
          return (
            <article className="panel project-card" key={project.project_id}>
              <div className="project-title">
                <div className="project-icon">{project.name.slice(0, 1).toUpperCase()}</div>
                <div>
                  <h3>{project.name}</h3>
                  <small>{project.owning_team_name ?? "Project workspace"}</small>
                </div>
                {membership?.role && <span className="tag">{membership.role}</span>}
              </div>
              <div>
                <small>Environments</small>
                <p>
                  {project.environments.length
                    ? project.environments.map((environment) => environment.name).join(" · ")
                    : "No environments"}
                </p>
              </div>
              <div className="project-card-foot">
                <Link href={`/dashboard/projects/${project.project_id}`}>Open project workspace →</Link>
              </div>
            </article>
          );
        })}
      </div>
      <p className="notice" style={{ marginTop: 24 }}>
        Project membership and repository access are independent. Permissions can differ between projects.
      </p>
    </div>
  );
}
