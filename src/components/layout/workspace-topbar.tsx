"use client";

import type { RefObject } from "react";
import Link from "next/link";
import type { Project } from "@/lib/api/contracts";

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
    <header className="topbar sticky top-0 z-[5] flex h-16 items-center justify-between gap-[14px] border-b border-ownlayer-border bg-ownlayer-surface-subtle px-8 max-[740px]:grid max-[740px]:h-[106px] max-[740px]:grid-cols-[minmax(0,1fr)_auto_auto] max-[740px]:grid-rows-[64px_42px] max-[740px]:gap-2 max-[740px]:px-4">
      <Link
        className="hidden text-[22px] font-bold tracking-[-0.045em] text-ownlayer-brand max-[740px]:col-start-1 max-[740px]:row-start-1 max-[740px]:block max-[740px]:self-center"
        href="/dashboard/projects"
      >
        ownlayer
      </Link>
      <button
        ref={menuButtonRef}
        className="mobile-menu-button hidden min-h-11 items-center rounded-[var(--radius-sm)] border border-ownlayer-border bg-transparent px-2.5 text-[13px] text-ownlayer-text max-[740px]:col-start-3 max-[740px]:row-start-1 max-[740px]:inline-flex max-[740px]:h-11 max-[740px]:min-w-[72px] max-[740px]:justify-center max-[740px]:self-center max-[740px]:border-ownlayer-border max-[740px]:bg-ownlayer-surface"
        type="button"
        aria-expanded={navigationOpen}
        aria-controls="workspace-sidebar"
        onClick={onToggleNavigation}
      >
        {navigationOpen ? "Close" : "Menu"}
      </button>
      <div className="flex min-w-0 items-center gap-[9px] text-sm text-ownlayer-muted max-[740px]:col-span-full max-[740px]:col-start-1 max-[740px]:row-start-2 max-[740px]:w-full max-[740px]:gap-1.5 max-[740px]:overflow-hidden max-[740px]:border-t max-[740px]:border-ownlayer-border max-[740px]:text-xs [&>a:hover]:text-ownlayer-text [&>span]:text-ownlayer-muted [&>strong]:overflow-hidden [&>strong]:text-ellipsis [&>strong]:whitespace-nowrap [&>strong]:font-medium [&>strong]:text-ownlayer-text [&>strong]:max-[740px]:ml-auto [&>strong]:max-[740px]:text-[11px]">
        <span className="max-[740px]:hidden">{projectOrganizationName}</span>
        <span className="max-[740px]:hidden">/</span>
        {pathname === "/dashboard/projects" ? (
          <strong>Projects</strong>
        ) : pathname === "/dashboard/account" ? (
          <strong>{active === "account" ? "My account" : "All projects"}</strong>
        ) : (
          <>
            <Link className="max-[740px]:hidden" href="/dashboard/projects">
              Projects
            </Link>
            <span className="max-[740px]:hidden">/</span>
            <select
              className="max-w-[min(250px,30vw)] appearance-none border-0 bg-transparent p-0 font-inherit text-inherit text-ownlayer-muted max-[740px]:hidden"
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
            <span className="max-[740px]:hidden">/</span>
            <strong>{activeLabel}</strong>
          </>
        )}
      </div>
      <div className="topbar-right col-start-2 row-start-1 flex flex-wrap items-center gap-2">
        {project && !isGlobal && (
          <span
            className="secure-label rounded-full border border-ownlayer-border px-2 py-1 text-[11px] capitalize text-ownlayer-muted max-[740px]:hidden"
            title={sampleMode ? "Read-only sample. Changes are not sent to your backend." : undefined}
          >
            {sampleMode ? "Admin" : projectRoleLabel}
          </span>
        )}
        <button
          className="inline-flex h-9 min-h-9 w-[168px] min-w-[168px] items-center justify-center rounded-lg border border-ownlayer-border bg-ownlayer-surface p-2 text-xs text-ownlayer-text max-[740px]:h-11 max-[740px]:min-h-11 max-[740px]:w-16 max-[740px]:min-w-16 max-[740px]:px-2.5 max-[740px]:text-[13px]"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
        >
          <span className="hidden items-center gap-2 min-[741px]:inline-flex max-[740px]:hidden">
            <span className={theme === "light" ? "text-ownlayer-brand" : ""}>Light</span>
            <span aria-hidden="true">/</span>
            <span className={theme === "dark" ? "text-ownlayer-brand" : ""}>Dark</span>
          </span>
          <span className="hidden max-[740px]:inline">{theme === "dark" ? "Light" : "Dark"}</span>
        </button>
      </div>
    </header>
  );
}
