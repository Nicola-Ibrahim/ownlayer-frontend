import type { ReactNode } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { projects, sections, type Project } from "./preview-data";

export function PreviewFrame({
  project,
  projectId,
  section,
  onNavigate,
  onProjectChange,
  children,
}: {
  project: Project;
  projectId: string;
  section: string;
  onNavigate: (section: string) => void;
  onProjectChange: (projectId: string) => void;
  children: ReactNode;
}) {
  return (
    <main className="shell preview-shell">
      <aside className="sidebar">
        <Link className="brand" href="/">
          <span className="brand-mark">DH</span>
          <span className="brand-name">Developers Hub</span>
        </Link>
        <div className="preview-callout">
          <strong>Interactive preview</strong>
          <span>Sample data · Read only</span>
        </div>
        <nav className="nav" aria-label="Global">
          <button
            className={`nav-item ${section === "projects" ? "active" : ""}`}
            onClick={() => onNavigate("projects")}
          >
            <span className="nav-icon">▦</span>
            <span>All projects</span>
            <span className="preview-count">5</span>
          </button>
        </nav>
        <label className="switcher">
          <small>Active project</small>
          <select
            aria-label="Choose sample project"
            value={projectId}
            onChange={(event) => onProjectChange(event.target.value)}
          >
            {projects.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <div className="nav-label">PROJECT WORKSPACE</div>
        <nav className="nav" aria-label="Project workspace">
          {sections.slice(0, 5).map(([id, label]) => (
            <button
              key={id}
              className={`nav-item ${section === id ? "active" : ""}`}
              onClick={() => onNavigate(id)}
            >
              <span className="nav-icon">
                {
                  (
                    {
                      overview: "▤",
                      repositories: "⌘",
                      delivery: "◇",
                      resources: "◉",
                      activity: "⌁",
                    } as Record<string, string>
                  )[id]
                }
              </span>
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="nav-label">ADMINISTRATION</div>
        <nav className="nav" aria-label="Administration">
          {sections.slice(5, 7).map(([id, label]) => (
            <button
              key={id}
              className={`nav-item ${section === id ? "active" : ""}`}
              onClick={() => onNavigate(id)}
            >
              <span className="nav-icon">{id === "integrations" ? "⛓" : "⚙"}</span>
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="nav-label">ACCOUNT</div>
        <nav className="nav">
          <button
            className={`nav-item ${section === "account" ? "active" : ""}`}
            onClick={() => onNavigate("account")}
          >
            <span className="nav-icon">◉</span>
            <span>My account</span>
          </button>
        </nav>
        <div className="sidebar-bottom">
          <span className="avatar">N</span>
          <div className="user-copy">
            <strong>Nicolai Ibrahim</strong>
            <span>Preview administrator</span>
          </div>
        </div>
      </aside>
      <section className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            <button className="preview-crumb" onClick={() => onNavigate("projects")}>
              Projects
            </button>
            <span>/</span>
            {section === "projects"
              ? "All projects"
              : section === "account"
                ? "My account"
                : `${project.name} / ${sections.find(([id]) => id === section)?.[1] ?? "Overview"}`}
          </div>
          <div className="topbar-right">
            <span className="environment-pill">Sample workspace</span>
            <ThemeToggle />
            <Link className="secondary-button" href="/login">
              Sign in
            </Link>
          </div>
        </header>
        <div className="content-wrap">
          <div className="preview-banner">
            <span>PREVIEW MODE</span> Sample data is local and simulated. Actions do not change real projects
            or infrastructure. <Link href="/">Exit preview</Link>
          </div>
          {children}
          <footer className="preview-footer">
            <span>Developers Hub sample workspace</span>
            <span>All names, projects, resources and events shown here are fictional.</span>
          </footer>
        </div>
      </section>
    </main>
  );
}
