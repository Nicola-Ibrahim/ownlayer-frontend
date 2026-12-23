"use client";

import { alertClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useWorkspace } from "@/providers/workspace-provider";
import { isSampleWorkspaceEnabled } from "@/lib/sample/session";
import { useTheme } from "@/providers/theme-provider";
import { getProjectRole } from "@/lib/project-access";

import { navigationLabel } from "./workspace-navigation-model";
import { WorkspaceSidebar } from "./workspace-sidebar";
import { WorkspaceTopbar } from "./workspace-topbar";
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
      <main className="grid min-w-0 min-h-screen content-center justify-items-center gap-[18px] p-6 text-center">
        <p role="status">Checking your session…</p>
      </main>
    );
  if (!principal)
    return (
      <main className="grid min-w-0 min-h-screen content-center justify-items-center gap-[18px] p-6 text-center">
        <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5">
          <h1>{error ? "Ownlayer is unavailable" : "Redirecting to sign in"}</h1>
          {error ? (
            <>
              <p role="alert">{error}</p>
              <button className={buttonClassName("primary")} onClick={() => void refresh()}>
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
  const onboarding = pathname.endsWith("/services/configure");
  return (
    <>
      <a
        className="fixed left-2 top-2 z-[100] -translate-y-[160%] border-2 border-ownlayer-accent bg-ownlayer-surface px-[14px] py-2.5 focus:translate-y-0"
        href="#workspace-content"
      >
        Skip to main content
      </a>
      <div
        className={`shell ${onboarding ? "block min-h-screen" : "flex min-h-screen max-[740px]:block"} ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}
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
          onboarding={onboarding}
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
        <main
          id="workspace-content"
          className={`main-content min-w-0 flex-1 ${onboarding ? "min-h-screen w-full" : ""}`}
          tabIndex={-1}
          inert={navigationOpen}
        >
          {!onboarding && (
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
          )}
          {sampleMode && (
            <span className="sr-only" role="status">
              Sample workspace is read only. Changes are not sent to your backend.
            </span>
          )}
          {error && (
            <div className={alertClassName("error")} role="alert">
              {error}
            </div>
          )}
          {transitioning ? (
            <p
              role="status"
              className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10"
            >
              Switching project…
            </p>
          ) : (
            <div
              className={`page-transition-shell motion-safe:animate-[page-enter_180ms_cubic-bezier(0.2,0.75,0.25,1)] ${onboarding ? "min-h-screen" : ""}`}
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
