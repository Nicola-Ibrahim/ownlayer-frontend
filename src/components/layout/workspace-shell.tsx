"use client";
import "./workspace-shell.module.css";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useWorkspace } from "@/providers/workspace-provider";
import { isSampleWorkspaceEnabled } from "@/lib/api/sample-workspace";
import { useTheme } from "@/providers/theme-provider";

const configureLinks = [
  ["integrations", "Source control"],
  ["repositories", "Repositories"],
  ["services", "Services"],
  ["environments", "Environments"],
  ["hosting", "Hosting setup"],
] as const;
const operateLinks = [
  ["delivery", "Delivery"],
  ["infrastructure", "Infrastructure"],
  ["resources", "Temporary resources"],
  ["activity", "Activity"],
] as const;
const manageLinks = [["settings", "Settings & access"]] as const;
type NavName =
  | (typeof configureLinks)[number][0]
  | (typeof operateLinks)[number][0]
  | (typeof manageLinks)[number][0]
  | "overview"
  | "projects"
  | "project"
  | "panel"
  | "logout";
const NavIcon = ({ name }: { name: NavName }) => (
  <span className={`nav-icon icon-${name}`} aria-hidden="true" />
);
export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const {
    principal,
    projects,
    organizations,
    project,
    loading,
    transitioning,
    error,
    selectProject,
    signOut,
    refresh,
  } = useWorkspace();
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const sampleMode = isSampleWorkspaceEnabled();
  const [organizationSelection, setOrganizationSelection] = useState("");
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const closeNavigation = useCallback(() => {
    setNavigationOpen(false);
    window.requestAnimationFrame(() => menuButtonRef.current?.focus());
  }, []);
  const selectedOrganizationId =
    organizationSelection || project?.organization_id || organizations[0]?.organization_id || "";
  const selectedOrganization = organizations.find(
    (organization) => organization.organization_id === selectedOrganizationId,
  );
  const visibleProjects = projects
    .filter((item) => item.organization_id === selectedOrganizationId)
    .sort(
      (left, right) =>
        Number(right.project_id === project?.project_id) - Number(left.project_id === project?.project_id),
    );
  useEffect(() => {
    if (!loading && !principal && (!error || error.startsWith("Your session ended")))
      router.replace(`/login?next=${encodeURIComponent(`${pathname}${window.location.search}`)}`);
  }, [loading, principal, error, pathname, router]);
  useEffect(() => {
    const projectId = pathname.match(/^\/dashboard\/projects\/([^/]+)/)?.[1];
    if (!loading && principal && projectId && project?.project_id !== projectId) {
      void selectProject(projectId);
    }
  }, [loading, pathname, principal, project?.project_id, selectProject]);
  useEffect(() => {
    if (!navigationOpen) return;
    const frame = window.requestAnimationFrame(() => closeButtonRef.current?.focus());
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeNavigation();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [closeNavigation, navigationOpen]);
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
          <h1>{error ? "Ownlayer is unavailable" : "Redirecting to sign in"}</h1>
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
  const activeLabel =
    [...configureLinks, ...operateLinks, ...manageLinks].find(([id]) => id === active)?.[1] ?? "Overview";
  const scoped = (part: string) =>
    project
      ? `/dashboard/projects/${project.project_id}/${part === "overview" ? "" : part}`
      : "/dashboard/projects";
  const switchProject = (id: string) => {
    if (!id) return;
    if (isGlobal) void selectProject(id);
    else router.push(`/dashboard/projects/${id}`);
  };
  return (
    <>
      <a className="skip-link" href="#workspace-content">
        Skip to main content
      </a>
      <div
        className={`shell ${sidebarCollapsed ? "sidebar-collapsed" : ""} ${pathname.endsWith("/services/configure") ? "onboarding-shell" : ""}`}
      >
        <aside
          id="workspace-sidebar"
          className={`sidebar transition-[width,flex-basis] duration-200 ease-out motion-reduce:transition-none ${navigationOpen ? "navigation-open" : ""}`}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a")) setNavigationOpen(false);
          }}
        >
          <div className="brand">
            <Link className="brand-home" href="/dashboard/projects">
              <span className="brand-name">ownlayer</span>
            </Link>
            <button
              className="sidebar-panel-toggle"
              type="button"
              aria-label={sidebarCollapsed ? "Expand navigation" : "Collapse navigation"}
              aria-expanded={!sidebarCollapsed}
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            >
              <NavIcon name="panel" />
            </button>
          </div>
          <button
            ref={closeButtonRef}
            className="sidebar-close-button"
            type="button"
            onClick={closeNavigation}
            aria-label="Close navigation"
          >
            Close
          </button>
          <label className="switcher">
            <span className="workspace-avatar" aria-hidden="true">
              {(selectedOrganization?.name ?? "WS")
                .split(/\s+/)
                .map((part) => part[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </span>
            <span className="workspace-copy" aria-hidden="true">
              <span className="mobile-workspace-label">Workspace</span>
              <strong>{selectedOrganization?.name ?? "Workspace"}</strong>
              <small className="desktop-workspace-subtitle">Workspace</small>
              <small className="mobile-workspace-subtitle">Project navigation</small>
            </span>
            <span className="workspace-chevron" aria-hidden="true">
              ⌄
            </span>
            <select
              aria-label="Switch organization"
              value={selectedOrganizationId}
              disabled={transitioning || !organizations.length}
              onChange={(event) => {
                const organizationId = event.target.value;
                setOrganizationSelection(organizationId);
                const firstProject = projects.find((item) => item.organization_id === organizationId);
                if (firstProject) switchProject(firstProject.project_id);
                else if (!isGlobal) router.push("/dashboard/projects");
              }}
            >
              {organizations.map((organization) => (
                <option key={organization.organization_id} value={organization.organization_id}>
                  {organization.name}
                </option>
              ))}
            </select>
          </label>
          <div className="mobile-workspace-group-title">Workspace</div>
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
          {!isGlobal && project && (
            <section className="mobile-project-heading" aria-label="Current project">
              <h2>{project.name}</h2>
              <p>Customer-owned infrastructure</p>
            </section>
          )}
          <div className="nav-label project-list-label">
            <span>Projects</span>
            <span>{visibleProjects.length}</span>
          </div>
          <nav className="nav project-list" aria-label="Projects">
            {visibleProjects.map((item) => {
              const current = !isGlobal && item.project_id === project?.project_id;
              return (
                <Fragment key={item.project_id}>
                  <Link
                    className={`nav-item project-item ${current ? "project-current" : ""}`}
                    aria-current={current ? "location" : undefined}
                    href={`/dashboard/projects/${item.project_id}`}
                  >
                    <span className="project-chevron" aria-hidden="true">
                      {current ? "⌄" : "›"}
                    </span>
                    <span className={`project-icon-tile ${current ? "project-icon-current" : ""}`}>
                      <NavIcon name={current ? "overview" : "project"} />
                    </span>
                    <span>{item.name}</span>
                  </Link>
                  {current && !isGlobal && (
                    <div className="project-route-groups">
                      <nav className="nav" aria-label="Project navigation">
                        <Link
                          className={`nav-item ${active === "overview" ? "active" : ""}`}
                          aria-current={active === "overview" ? "page" : undefined}
                          href={scoped("overview")}
                        >
                          <NavIcon name="overview" />
                          <span>Overview</span>
                        </Link>
                      </nav>
                      <div className="nav-label">Configure</div>
                      <nav className="nav" aria-label="Configure">
                        {configureLinks.map(([id, label]) => (
                          <Link
                            key={id}
                            className={`nav-item ${active === id ? "active" : ""}`}
                            aria-current={active === id ? "page" : undefined}
                            href={scoped(id)}
                          >
                            <NavIcon name={id} />
                            <span>{label}</span>
                          </Link>
                        ))}
                      </nav>
                      <div className="nav-label">Operate</div>
                      <nav className="nav" aria-label="Operate">
                        {operateLinks.map(([id, label]) => (
                          <Link
                            key={id}
                            className={`nav-item ${active === id ? "active" : ""}`}
                            aria-current={active === id ? "page" : undefined}
                            href={scoped(id)}
                          >
                            <NavIcon name={id} />
                            <span className="nav-label-desktop">{label}</span>
                            <span className="nav-label-mobile">
                              {id === "delivery" ? "Delivery & logs" : label}
                            </span>
                          </Link>
                        ))}
                      </nav>
                      <div className="nav-label">Manage</div>
                      <nav className="nav" aria-label="Manage">
                        {manageLinks.map(([id, label]) => (
                          <Link
                            key={id}
                            className={`nav-item ${active === id ? "active" : ""}`}
                            aria-current={active === id ? "page" : undefined}
                            href={`${scoped(id)}?tab=members`}
                          >
                            <NavIcon name={id} />
                            <span>{label}</span>
                          </Link>
                        ))}
                      </nav>
                    </div>
                  )}
                </Fragment>
              );
            })}
          </nav>
          <div className="sidebar-bottom">
            <Link className="account-link" href="/dashboard/account" aria-label="My account">
              <span className="avatar">
                {(principal.display_name || principal.user_name)
                  .split(/\s+/)
                  .map((part) => part[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
              <span className="user-copy">
                <strong>{principal.display_name || principal.user_name}</strong>
                <span>My account</span>
              </span>
            </Link>
            <button
              className="icon-button"
              disabled={transitioning}
              onClick={() => void signOut()}
              aria-label="Sign out"
            >
              <NavIcon name="logout" />
            </button>
          </div>
        </aside>
        {navigationOpen && (
          <button
            className="navigation-backdrop"
            type="button"
            aria-label="Dismiss navigation backdrop"
            onClick={closeNavigation}
          />
        )}
        <main id="workspace-content" className="main-content" tabIndex={-1} inert={navigationOpen}>
          <header className="topbar">
            <Link className="mobile-brand" href="/dashboard/projects">
              ownlayer
            </Link>
            <button
              ref={menuButtonRef}
              className="mobile-menu-button"
              type="button"
              aria-expanded={navigationOpen}
              aria-controls="workspace-sidebar"
              onClick={() => setNavigationOpen((open) => !open)}
            >
              {navigationOpen ? "Close" : "Menu"}
            </button>
            <div className="breadcrumb">
              <span>
                {organizations.find((item) => item.organization_id === project?.organization_id)?.name ??
                  "Workspace"}
              </span>
              <span>/</span>
              {pathname === "/dashboard/projects" ? (
                <strong>Projects</strong>
              ) : pathname === "/dashboard/account" ? (
                <strong>{active === "account" ? "My account" : "All projects"}</strong>
              ) : (
                <>
                  <Link href="/dashboard/projects">Projects</Link>
                  <span>/</span>
                  <select
                    className="breadcrumb-project-select"
                    aria-label="Switch project"
                    value={project?.project_id ?? ""}
                    disabled={
                      transitioning ||
                      !projects.some((item) => item.organization_id === selectedOrganizationId)
                    }
                    onChange={(event) => switchProject(event.target.value)}
                  >
                    <option value="">All projects</option>
                    {projects
                      .filter((item) => item.organization_id === selectedOrganizationId)
                      .map((item) => (
                        <option key={item.project_id} value={item.project_id}>
                          {item.name}
                        </option>
                      ))}
                  </select>
                  <span>/</span>
                  <strong>{activeLabel}</strong>
                </>
              )}
            </div>
            <div className="topbar-right">
              {project && !isGlobal && (
                <span
                  className="secure-label"
                  title={sampleMode ? "Read-only sample. Changes are not sent to your backend." : undefined}
                >
                  {sampleMode
                    ? "Admin"
                    : (principal.memberships.find((item) => item.project_id === project.project_id)?.role ??
                      "Project")}
                </span>
              )}
              <button
                className="icon-button theme-switch"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              >
                <span className="theme-switch-desktop">
                  <span className={theme === "light" ? "theme-current" : ""}>Light</span>
                  <span aria-hidden="true">/</span>
                  <span className={theme === "dark" ? "theme-current" : ""}>Dark</span>
                </span>
                <span className="theme-switch-mobile">{theme === "dark" ? "Light" : "Dark"}</span>
              </button>
            </div>
          </header>
          {sampleMode && (
            <span className="visually-hidden" role="status">
              Sample workspace is read only. Changes are not sent to your backend.
            </span>
          )}
          {error && (
            <div className="alert error" role="alert">
              {error}
            </div>
          )}
          {transitioning ? (
            <p role="status" className="content-wrap">
              Switching project…
            </p>
          ) : (
            <div
              className="page-transition-shell motion-safe:animate-[page-enter_180ms_cubic-bezier(0.2,0.75,0.25,1)]"
              key={`${principal.session_id}:${project?.project_id ?? "global"}:${pathname}`}
            >
              {children}
            </div>
          )}
        </main>
      </div>
    </>
  );
}
