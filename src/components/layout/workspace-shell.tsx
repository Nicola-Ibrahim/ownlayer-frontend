"use client";
import "./workspace-shell.module.css";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useWorkspace } from "@/providers/workspace-provider";
import { Icon } from "@/components/ui/icon";
import { useTheme } from "@/providers/theme-provider";

const projectLinks = [
  ["overview", "Overview"],
  ["repositories", "Repositories"],
  ["delivery", "Delivery"],
  ["resources", "Resources"],
  ["activity", "Activity"],
] as const;
const administrationLinks = [
  ["integrations", "Integrations"],
  ["settings", "Project settings"],
] as const;
type NavName =
  | (typeof projectLinks)[number][0]
  | (typeof administrationLinks)[number][0]
  | "projects"
  | "account";
const navIcons: Record<NavName, React.ReactNode> = {
  projects: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  ),
  overview: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="3" width="8" height="8" rx="1" />
      <rect x="13" y="3" width="8" height="5" rx="1" />
      <rect x="13" y="10" width="8" height="11" rx="1" />
      <rect x="3" y="13" width="8" height="8" rx="1" />
    </svg>
  ),
  repositories: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 4h14v16H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 8h6" />
    </svg>
  ),
  delivery: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 5h6v6H4zM14 13h6v6h-6zM7 11v4a2 2 0 0 0 2 2h5M17 7v4" />
      <path d="m15 9 2-2 2 2" />
    </svg>
  ),
  resources: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0" />
    </svg>
  ),
  activity: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 12h4l3-8 4 16 3-8h4" />
    </svg>
  ),
  integrations: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 7V5a2 2 0 0 1 4 0v2M12 17v2a2 2 0 0 1-4 0v-2M7 8h10a3 3 0 0 1 0 6H7a3 3 0 0 1 0-6Z" />
    </svg>
  ),
  settings: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" />
      <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1-.1 1.8Z" />
    </svg>
  ),
  account: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  ),
};
const NavIcon = ({ name }: { name: keyof typeof navIcons }) => (
  <span className="nav-icon">{navIcons[name]}</span>
);
export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const { principal, projects, project, loading, transitioning, error, selectProject, signOut, refresh } =
    useWorkspace();
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const [projectSearch, setProjectSearch] = useState("");
  useEffect(() => {
    if (!loading && !principal && (!error || error.startsWith("Your session ended")))
      router.replace(`/login?next=${encodeURIComponent(`${pathname}${window.location.search}`)}`);
  }, [loading, principal, error, pathname, router]);
  if (loading)
    return (
      <main className="center-screen">
        <p role="status">Checking your session…</p>
      </main>
    );
  if (!principal)
    return (
      <main className="center-screen">
        <section className="panel">
          <h1>{error ? "Workspace unavailable" : "Redirecting to sign in"}</h1>
          {error ? (
            <>
              <p role="alert">{error}</p>
              <button className="primary-button" onClick={() => void refresh()}>
                Retry
              </button>
            </>
          ) : (
            <p role="status">Checking your session…</p>
          )}
        </section>
      </main>
    );
  const isGlobal = pathname === "/dashboard/projects" || pathname === "/dashboard/account";
  const projectPath = pathname.match(/^\/dashboard\/projects\/[^/]+(?:\/(.*))?$/)?.[1];
  const active =
    pathname === "/dashboard/projects"
      ? "projects"
      : pathname === "/dashboard/account"
        ? "account"
        : projectPath?.split("/")[0] || "overview";
  const scoped = (part: string) =>
    project
      ? `/dashboard/projects/${project.project_id}/${part === "overview" ? "" : part}`
      : "/dashboard/projects";
  const switchProject = (id: string) => {
    if (!id) return;
    setProjectSearch("");
    if (isGlobal) void selectProject(id);
    else router.push(`/dashboard/projects/${id}`);
  };
  return (
    <>
      <a className="skip-link" href="#workspace-content">
        Skip to main content
      </a>
      <div className={`shell ${collapsed ? "shell-collapsed" : ""}`}>
        <aside className="sidebar">
          <Link className="brand" href="/dashboard/projects">
            <span className="brand-mark">DH</span>
            <span className="brand-name">Developers Hub</span>
          </Link>
          <nav className="nav" aria-label="Global">
            <Link
              className={`nav-item ${isGlobal && active === "projects" ? "active" : ""}`}
              aria-current={isGlobal && active === "projects" ? "page" : undefined}
              href="/dashboard/projects"
            >
              <NavIcon name="projects" />
              <span>All projects</span>
            </Link>
          </nav>
          <label className="switcher">
            <small>Active project</small>
            <input
              list="workspace-projects"
              aria-label="Search and switch project"
              disabled={transitioning || !projects.length}
              value={projectSearch || project?.name || ""}
              onChange={(event) => {
                const value = event.target.value;
                setProjectSearch(value);
                const match = projects.find((item) => item.name === value);
                if (match) switchProject(match.project_id);
              }}
              onBlur={() => setProjectSearch("")}
              placeholder="Search projects…"
            />
            <datalist id="workspace-projects">
              {projects.map((item) => (
                <option key={item.project_id} value={item.name} />
              ))}
            </datalist>
          </label>
          <div className="nav-label">PROJECT WORKSPACE</div>
          <nav className="nav" aria-label="Project workspace">
            {projectLinks.map(([id, label]) => (
              <Link
                key={id}
                className={`nav-item ${!isGlobal && active === id ? "active" : ""}`}
                aria-current={!isGlobal && active === id ? "page" : undefined}
                href={scoped(id)}
              >
                <NavIcon name={id} />
                <span>{label}</span>
              </Link>
            ))}
          </nav>
          <div className="nav-label">ADMINISTRATION</div>
          <nav className="nav" aria-label="Administration">
            {administrationLinks.map(([id, label]) => (
              <Link
                key={id}
                className={`nav-item ${!isGlobal && active === id ? "active" : ""}`}
                aria-current={!isGlobal && active === id ? "page" : undefined}
                href={scoped(id)}
              >
                <NavIcon name={id} />
                <span>{label}</span>
              </Link>
            ))}
          </nav>
          <div className="nav-label">ACCOUNT</div>
          <nav className="nav" aria-label="Account">
            <Link
              className={`nav-item ${pathname === "/dashboard/account" ? "active" : ""}`}
              aria-current={pathname === "/dashboard/account" ? "page" : undefined}
              href="/dashboard/account"
            >
              <NavIcon name="account" />
              <span>My account</span>
            </Link>
          </nav>
          <div className="sidebar-bottom">
            <span className="avatar">{principal.user_name[0]?.toUpperCase()}</span>
            <div className="user-copy">
              <strong>{principal.user_name}</strong>
              <span>{project?.name ?? "All projects"}</span>
            </div>
            <button
              className="icon-button"
              disabled={transitioning}
              onClick={() => void signOut()}
              aria-label="Sign out"
            >
              <Icon name="logout" />
            </button>
          </div>
        </aside>
        <main id="workspace-content" className="main-content" tabIndex={-1}>
          <header className="topbar">
            <div className="breadcrumb">
              <button
                className="icon-button collapse-button"
                onClick={() => setCollapsed(!collapsed)}
                aria-label="Toggle sidebar"
              >
                <Icon name="panel" />
              </button>
              <Link href="/dashboard/projects">Workspace</Link>
              <span>/</span>
              <strong>
                {isGlobal
                  ? active === "account"
                    ? "My account"
                    : "All projects"
                  : (project?.name ?? "Loading project")}
              </strong>
              {!isGlobal && active !== "overview" && (
                <>
                  <span>/</span>
                  <strong>{active.replaceAll("-", " ")}</strong>
                </>
              )}
            </div>
            <div className="topbar-right">
              <button
                className="icon-button"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              >
                <Icon name={theme === "dark" ? "sun" : "moon"} />
              </button>
              {project && !isGlobal && (
                <span className="secure-label">
                  {principal.memberships.find((item) => item.project_id === project.project_id)?.role ??
                    "Project"}
                </span>
              )}
            </div>
          </header>
          {error && (
            <div className="alert error" role="alert">
              {error}
            </div>
          )}
          {transitioning ? (
            <p role="status" className="content-wrap">
              Updating workspace session…
            </p>
          ) : (
            <div key={`${principal.session_id}:${project?.project_id ?? "global"}`}>{children}</div>
          )}
        </main>
      </div>
    </>
  );
}
