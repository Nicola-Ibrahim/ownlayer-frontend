"use client";

import { Fragment, type RefObject } from "react";
import Link from "next/link";
import type { BrowserPrincipal, Organization, Project } from "@/lib/api/contracts";
import {
  configureLinks,
  manageLinks,
  navItemBaseClassName,
  navigationItemClassName,
  operateLinks,
  type NavName,
} from "./workspace-navigation-model";

function NavIcon({ name, className = "" }: { name: NavName; className?: string }) {
  return (
    <span
      className={`nav-icon icon-${name} inline-grid h-[17px] w-[17px] flex-[0_0_17px] place-items-center bg-current text-current ${className}`}
      aria-hidden="true"
    />
  );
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
  onboarding: boolean;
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
  onboarding,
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
        className={`${onboarding ? "hidden" : ""} sidebar sticky top-0 z-[6] flex h-screen w-[280px] flex-[0_0_280px] flex-col overflow-auto border-r border-ownlayer-border bg-ownlayer-surface-subtle p-4 text-ownlayer-text transition-[width,flex-basis] duration-200 ease-out max-[1050px]:w-[244px] max-[1050px]:flex-[0_0_244px] max-[1050px]:p-[14px] max-[740px]:fixed max-[740px]:inset-y-0 max-[740px]:left-0 max-[740px]:z-20 max-[740px]:hidden max-[740px]:h-dvh max-[740px]:w-[min(430px,100vw)] max-[740px]:border-r max-[740px]:p-4 max-[740px]:shadow-[var(--shadow)] motion-reduce:transition-none ${navigationOpen ? "navigation-open max-[740px]:!flex" : ""}`}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) onNavigate();
        }}
      >
        <div className="brand mb-2 flex min-h-12 items-center justify-between gap-2 px-2 pr-0 max-[740px]:mb-4">
          <Link
            className="brand-home flex min-w-0 items-center text-[27px] font-[650] tracking-[-0.045em] text-ownlayer-brand max-[740px]:text-[22px] max-[740px]:font-bold"
            href="/dashboard/projects"
          >
            <span className="brand-name">ownlayer</span>
          </Link>
          <button
            className="sidebar-panel-toggle grid min-w-0 h-6 w-6 flex-[0_0_24px] place-items-center rounded-[5px] border-0 bg-transparent p-[3px] text-ownlayer-muted hover:bg-ownlayer-surface-hover hover:text-ownlayer-text"
            type="button"
            aria-label={sidebarCollapsed ? "Expand navigation" : "Collapse navigation"}
            aria-expanded={!sidebarCollapsed}
            onClick={toggleCollapsed}
          >
            <NavIcon name="panel" className="!h-[18px] !w-[18px] !flex-[0_0_18px]" />
          </button>
        </div>
        <button
          ref={closeButtonRef}
          className="sidebar-close-button absolute top-3 right-3 hidden min-h-10 items-center rounded-[var(--radius-sm)] border border-ownlayer-border bg-ownlayer-surface px-2.5 text-xs text-ownlayer-text max-[740px]:inline-flex"
          type="button"
          onClick={closeNavigation}
          aria-label="Close navigation"
        >
          Close
        </button>
        <label className="switcher relative mb-5 flex min-h-[58px] items-center gap-2 rounded-lg border border-ownlayer-border bg-ownlayer-surface px-2.5 py-2.5 max-[740px]:mb-3 max-[740px]:min-h-[92px] max-[740px]:flex-col max-[740px]:items-start max-[740px]:gap-1 max-[740px]:px-3.5 max-[740px]:py-3 max-[740px]:after:hidden">
          <span
            className="workspace-avatar grid min-w-0 h-[34px] w-[34px] flex-[0_0_34px] place-items-center rounded-[6px] bg-ownlayer-brand-subtle text-[10px] font-[650] text-ownlayer-brand max-[740px]:hidden"
            aria-hidden="true"
          >
            {selectedOrganizationName
              .split(/\s+/)
              .map((part) => part[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
          </span>
          <span
            className="workspace-copy grid min-w-0 flex-1 gap-0.5 max-[740px]:w-full max-[740px]:gap-1"
            aria-hidden="true"
          >
            <span className="mobile-workspace-label hidden text-xs text-ownlayer-muted max-[740px]:block">
              Workspace
            </span>
            <strong className="overflow-hidden text-xs font-semibold text-ellipsis whitespace-nowrap text-ownlayer-text max-[740px]:text-[17px]">
              {selectedOrganizationName}
            </strong>
            <small className="desktop-workspace-subtitle p-0 text-[10px] font-normal tracking-normal text-ownlayer-muted normal-case max-[740px]:hidden">
              Workspace
            </small>
            <small className="mobile-workspace-subtitle hidden p-0 text-[10px] font-normal tracking-normal text-ownlayer-muted normal-case max-[740px]:block max-[740px]:text-xs">
              Project navigation
            </small>
          </span>
          <span className="workspace-chevron hidden text-xs text-ownlayer-muted" aria-hidden="true">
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
        <div className="mobile-workspace-group-title mt-1 mb-1.5 hidden font-semibold max-[740px]:block">
          Workspace
        </div>
        <nav className="nav m-0 grid min-w-0 gap-0.5 max-[740px]:mb-3" aria-label="Global">
          <Link
            className={`${navigationItemClassName(isGlobal && active === "projects")} min-h-[38px] px-2.5 py-[7px]`}
            aria-current={isGlobal && active === "projects" ? "page" : undefined}
            href="/dashboard/projects"
          >
            <NavIcon name="projects" />
            <span>All projects</span>
          </Link>
        </nav>
        {!isGlobal && project && (
          <section
            className="mobile-project-heading mx-0 mt-0.5 mb-2 hidden max-[740px]:block"
            aria-label="Current project"
          >
            <h2 className="mb-1 text-lg">{project.name}</h2>
            <p className="m-0 text-xs text-ownlayer-muted">Customer-owned infrastructure</p>
          </section>
        )}
        <div className="nav-label project-list-label my-2 mb-1 flex min-h-5 justify-between px-2 py-0 text-[10px] font-semibold tracking-[0.08em] text-ownlayer-muted uppercase max-[740px]:hidden">
          <span>Projects</span>
          <span>{visibleProjects.length}</span>
        </div>
        <nav
          className="nav project-list m-0 grid min-w-0 gap-2 max-[740px]:block max-[740px]:w-full"
          aria-label="Projects"
        >
          {visibleProjects.map((item) => {
            const current = !isGlobal && item.project_id === project?.project_id;
            return (
              <Fragment key={item.project_id}>
                <Link
                  className={`${navItemBaseClassName} project-item min-h-10 px-2 py-1.5 max-[740px]:hidden ${current ? "project-current bg-ownlayer-surface-hover text-ownlayer-text" : "hover:bg-ownlayer-surface-hover hover:text-ownlayer-text"}`}
                  aria-current={current ? "location" : undefined}
                  href={`/dashboard/projects/${item.project_id}`}
                >
                  <span
                    className="project-chevron inline-grid w-2.5 flex-[0_0_10px] place-items-center text-sm text-ownlayer-muted"
                    aria-hidden="true"
                  >
                    {current ? "⌄" : "›"}
                  </span>
                  <span
                    className={`project-icon-tile grid min-w-0 h-[25px] w-[25px] flex-[0_0_25px] place-items-center rounded-md ${current ? "project-icon-current bg-ownlayer-brand-subtle" : "bg-ownlayer-surface-raised"}`}
                  >
                    <NavIcon
                      name={current ? "overview" : "project"}
                      className={
                        current
                          ? "text-ownlayer-brand"
                          : "!h-[15px] !w-[15px] !flex-[0_0_15px] text-ownlayer-muted"
                      }
                    />
                  </span>
                  <span>{item.name}</span>
                </Link>
                {current && (
                  <div className="project-route-groups ml-2 grid min-w-0 w-[calc(100%-24px)] gap-[3px] max-[740px]:m-0 max-[740px]:w-full max-[740px]:gap-2.5">
                    <nav
                      className="nav m-0 grid min-w-0 gap-0.5 max-[740px]:gap-1.5"
                      aria-label="Project navigation"
                    >
                      <Link
                        className={navigationItemClassName(active === "overview")}
                        aria-current={active === "overview" ? "page" : undefined}
                        href={scoped("overview")}
                      >
                        <NavIcon
                          name="overview"
                          className="max-[740px]:!h-[18px] max-[740px]:!w-[18px] max-[740px]:!flex-[0_0_18px]"
                        />
                        <span>Overview</span>
                      </Link>
                    </nav>
                    <div className="nav-label my-2 mb-[3px] px-0 py-[7px] pb-[3px] text-[9px] font-semibold tracking-[0.08em] text-ownlayer-muted uppercase max-[740px]:my-0.5 max-[740px]:mb-[-2px] max-[740px]:text-xs max-[740px]:normal-case max-[740px]:tracking-normal">
                      Configure
                    </div>
                    <nav className="nav m-0 grid min-w-0 gap-0.5 max-[740px]:gap-1.5" aria-label="Configure">
                      {configureLinks.map(([id, label]) => (
                        <Link
                          key={id}
                          className={navigationItemClassName(active === id)}
                          aria-current={active === id ? "page" : undefined}
                          href={scoped(id)}
                        >
                          <NavIcon
                            name={id}
                            className="max-[740px]:!h-[18px] max-[740px]:!w-[18px] max-[740px]:!flex-[0_0_18px]"
                          />
                          <span>{label}</span>
                        </Link>
                      ))}
                    </nav>
                    <div className="nav-label my-2 mb-[3px] px-0 py-[7px] pb-[3px] text-[9px] font-semibold tracking-[0.08em] text-ownlayer-muted uppercase max-[740px]:my-0.5 max-[740px]:mb-[-2px] max-[740px]:text-xs max-[740px]:normal-case max-[740px]:tracking-normal">
                      Operate
                    </div>
                    <nav className="nav m-0 grid min-w-0 gap-0.5 max-[740px]:gap-1.5" aria-label="Operate">
                      {operateLinks.map(([id, label]) => (
                        <Link
                          key={id}
                          className={navigationItemClassName(active === id)}
                          aria-current={active === id ? "page" : undefined}
                          href={scoped(id)}
                        >
                          <NavIcon
                            name={id}
                            className="max-[740px]:!h-[18px] max-[740px]:!w-[18px] max-[740px]:!flex-[0_0_18px]"
                          />
                          <span className="nav-label-desktop max-[740px]:hidden">{label}</span>
                          <span className="nav-label-mobile hidden max-[740px]:inline">
                            {id === "delivery" ? "Delivery & logs" : label}
                          </span>
                        </Link>
                      ))}
                    </nav>
                    <div className="nav-label my-2 mb-[3px] px-0 py-[7px] pb-[3px] text-[9px] font-semibold tracking-[0.08em] text-ownlayer-muted uppercase max-[740px]:my-0.5 max-[740px]:mb-[-2px] max-[740px]:text-xs max-[740px]:normal-case max-[740px]:tracking-normal">
                      Manage
                    </div>
                    <nav className="nav m-0 grid min-w-0 gap-0.5 max-[740px]:gap-1.5" aria-label="Manage">
                      {manageLinks.map(([id, label]) => (
                        <Link
                          key={id}
                          className={navigationItemClassName(active === id)}
                          aria-current={active === id ? "page" : undefined}
                          href={`${scoped(id)}?tab=members`}
                        >
                          <NavIcon
                            name={id}
                            className="max-[740px]:!h-[18px] max-[740px]:!w-[18px] max-[740px]:!flex-[0_0_18px]"
                          />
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
        <div className="sidebar-bottom mt-auto flex items-center gap-2.5 border-t border-ownlayer-border px-2 pt-3.5">
          <Link
            className="account-link flex min-w-0 flex-1 items-center gap-2.5 text-ownlayer-text"
            href="/dashboard/account"
            aria-label="My account"
          >
            <span className="avatar grid min-w-0 h-[34px] w-[34px] flex-[0_0_34px] place-items-center rounded-full border border-ownlayer-border bg-ownlayer-surface-hover text-xs font-[650] text-ownlayer-text">
              {(principal.display_name || principal.user_name)
                .split(/\s+/)
                .map((part) => part[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </span>
            <span className="user-copy grid min-w-0 flex-1 gap-[3px]">
              <strong className="wrap-anywhere text-[11px]">
                {principal.display_name || principal.user_name}
              </strong>
              <span className="text-[10px] text-ownlayer-muted">My account</span>
            </span>
          </Link>
          <button
            className="inline-grid h-[34px] min-h-[34px] w-[34px] flex-[0_0_34px] place-items-center rounded-md border border-transparent bg-transparent p-[5px] text-base text-ownlayer-muted hover:border-ownlayer-border hover:bg-ownlayer-surface hover:text-ownlayer-text"
            disabled={transitioning}
            onClick={signOut}
            aria-label="Sign out"
          >
            <NavIcon name="logout" />
          </button>
        </div>
      </aside>
      {navigationOpen && (
        <button
          className="navigation-backdrop fixed inset-0 z-[19] block h-full w-full border-0 bg-[#0008]"
          type="button"
          aria-label="Dismiss navigation backdrop"
          onClick={closeNavigation}
        />
      )}
    </>
  );
}
