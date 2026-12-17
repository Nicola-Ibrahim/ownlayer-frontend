"use client";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useWorkspace } from "@/providers/workspace-provider";
import { isSampleWorkspaceEnabled } from "@/lib/sample/session";
import { useTheme } from "@/providers/theme-provider";
import { getProjectRole } from "@/lib/project-access";

import { navigationLabel, WorkspaceSidebar, WorkspaceTopbar } from "./workspace-navigation";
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
  const activeLabel = navigationLabel(active);
  const projectRoleLabel = (() => {
    if (!project) return "Project access";
    const projectRole = getProjectRole(project.project_id, principal);
    if (projectRole) return projectRole;
    const organizationRole = organizations.find(
      (item) => item.organization_id === project.organization_id,
    )?.role;
    return organizationRole === "owner" || organizationRole === "admin"
      ? `Org ${organizationRole}`
      : "Project access";
  })();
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
        <WorkspaceSidebar
          principal={principal}
          organizations={organizations}
          project={project}
          active={active}
          isGlobal={isGlobal}
          transitioning={transitioning}
          navigationOpen={navigationOpen}
          sidebarCollapsed={sidebarCollapsed}
          selectedOrganizationId={selectedOrganizationId}
          selectedOrganizationName={selectedOrganization?.name ?? "Workspace"}
          visibleProjects={visibleProjects}
          closeButtonRef={closeButtonRef}
          closeNavigation={closeNavigation}
          onNavigate={() => setNavigationOpen(false)}
          toggleCollapsed={() => setSidebarCollapsed((collapsed) => !collapsed)}
          selectOrganization={(organizationId) => {
            setOrganizationSelection(organizationId);
            const firstProject = projects.find((item) => item.organization_id === organizationId);
            if (firstProject) switchProject(firstProject.project_id);
            else if (!isGlobal) router.push("/dashboard/projects");
          }}
          signOut={() => void signOut()}
          scoped={scoped}
        />
        <main id="workspace-content" className="main-content" tabIndex={-1} inert={navigationOpen}>
          <WorkspaceTopbar
            menuButtonRef={menuButtonRef}
            navigationOpen={navigationOpen}
            pathname={pathname}
            project={project}
            projects={projects}
            projectRoleLabel={projectRoleLabel}
            projectOrganizationName={
              organizations.find((item) => item.organization_id === project?.organization_id)?.name ??
              "Workspace"
            }
            selectedOrganizationId={selectedOrganizationId}
            transitioning={transitioning}
            isGlobal={isGlobal}
            active={active}
            activeLabel={activeLabel}
            sampleMode={sampleMode}
            theme={theme}
            toggleTheme={toggleTheme}
            onToggleNavigation={() => setNavigationOpen((open) => !open)}
            switchProject={switchProject}
          />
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
