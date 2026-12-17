"use client";

import { Fragment, type RefObject } from "react";
import Link from "next/link";
import type { BrowserPrincipal, Organization, Project } from "@/lib/api/contracts";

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

export function navigationLabel(active: string) {
  return (
    [...configureLinks, ...operateLinks, ...manageLinks].find(([id]) => id === active)?.[1] ?? "Overview"
  );
}

function NavIcon({ name }: { name: NavName }) {
  return <span className={`nav-icon icon-${name}`} aria-hidden="true" />;
}

type WorkspaceSidebarProps = {
  principal: BrowserPrincipal;
  organizations: Organization[];
  project: Project | null;
  active: string;
  isGlobal: boolean;
  transitioning: boolean;
  navigationOpen: boolean;
  sidebarCollapsed: boolean;
  selectedOrganizationId: string;
  selectedOrganizationName: string;
  visibleProjects: Project[];
  closeButtonRef: RefObject<HTMLButtonElement | null>;
  closeNavigation: () => void;
  onNavigate: () => void;
  toggleCollapsed: () => void;
  selectOrganization: (organizationId: string) => void;
  signOut: () => void;
  scoped: (part: string) => string;
};

export function WorkspaceSidebar({
  principal,
  organizations,
  project,
  active,
  isGlobal,
  transitioning,
  navigationOpen,
  sidebarCollapsed,
  selectedOrganizationId,
  selectedOrganizationName,
  visibleProjects,
  closeButtonRef,
  closeNavigation,
  onNavigate,
  toggleCollapsed,
  selectOrganization,
  signOut,
  scoped,
}: WorkspaceSidebarProps) {
  return (
    <>
      <aside
        id="workspace-sidebar"
        className={`sidebar transition-[width,flex-basis] duration-200 ease-out motion-reduce:transition-none ${navigationOpen ? "navigation-open" : ""}`}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) onNavigate();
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
            onClick={toggleCollapsed}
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
            {selectedOrganizationName
              .split(/\s+/)
              .map((part) => part[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
          </span>
          <span className="workspace-copy" aria-hidden="true">
            <span className="mobile-workspace-label">Workspace</span>
            <strong>{selectedOrganizationName}</strong>
            <small className="desktop-workspace-subtitle">Workspace</small>
            <small className="mobile-workspace-subtitle">Project navigation</small>
          </span>
          <span className="workspace-chevron" aria-hidden="true">
            ⌄
          </span>
          <select
            aria-label="Switch organization"
            value={selectedOrganizationId}
            disabled={transitioning || organizations.length === 0}
            onChange={(event) => selectOrganization(event.target.value)}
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
                {current && (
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
          <button className="icon-button" disabled={transitioning} onClick={signOut} aria-label="Sign out">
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
    </>
  );
}

export function WorkspaceTopbar({
  menuButtonRef,
  navigationOpen,
  pathname,
  project,
  projects,
  projectRoleLabel,
  projectOrganizationName,
  selectedOrganizationId,
  transitioning,
  isGlobal,
  active,
  activeLabel,
  sampleMode,
  theme,
  toggleTheme,
  onToggleNavigation,
  switchProject,
}: {
  menuButtonRef: RefObject<HTMLButtonElement | null>;
  navigationOpen: boolean;
  pathname: string;
  project: Project | null;
  projects: Project[];
  projectRoleLabel: string;
  projectOrganizationName: string;
  selectedOrganizationId: string;
  transitioning: boolean;
  isGlobal: boolean;
  active: string;
  activeLabel: string;
  sampleMode: boolean;
  theme: "light" | "dark";
  toggleTheme: () => void;
  onToggleNavigation: () => void;
  switchProject: (id: string) => void;
}) {
  return (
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
        onClick={onToggleNavigation}
      >
        {navigationOpen ? "Close" : "Menu"}
      </button>
      <div className="breadcrumb">
        <span>{projectOrganizationName}</span>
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
                transitioning || !projects.some((item) => item.organization_id === selectedOrganizationId)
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
            {sampleMode ? "Admin" : projectRoleLabel}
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
  );
}
