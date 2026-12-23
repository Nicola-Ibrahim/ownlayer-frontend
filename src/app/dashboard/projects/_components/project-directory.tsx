"use client";

import { alertClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import Link from "next/link";
import { useState } from "react";
import { useWorkspace } from "@/providers/workspace-provider";
import { isSampleWorkspaceEnabled } from "@/lib/sample/session";
import { getProjectRole } from "@/lib/project-access";

export function ProjectDirectory() {
  const { projects, organizations, principal, loading, error, refresh } = useWorkspace();
  const sampleMode = isSampleWorkspaceEnabled();
  const [search, setSearch] = useState("");
  return (
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10 grid content-start gap-5">
      <header className="flex min-h-[75px] items-start justify-between gap-4 max-[740px]:grid max-[740px]:gap-3">
        <div>
          <h1 className="mb-1 text-[29px] font-semibold leading-[35px] tracking-[-.04em] max-[740px]:mb-0 max-[740px]:text-[26px] max-[740px]:leading-[44px]">
            Projects
          </h1>
          <p className="text-[13px]">Manage the projects in your workspace.</p>
        </div>
        {sampleMode ? (
          <button
            className={buttonClassName("primary", "w-[208px] max-[740px]:!w-full max-[740px]:!min-h-11")}
            type="button"
            disabled
            title="The sample workspace is read only."
          >
            Create project
          </button>
        ) : (
          <Link
            className={buttonClassName("primary", "w-[208px] max-[740px]:!w-full max-[740px]:!min-h-11")}
            href="/dashboard/projects/new"
          >
            Create project
          </Link>
        )}
      </header>
      {loading && <p role="status">Loading projects…</p>}
      {error && (
        <p role="alert" className={alertClassName("error")}>
          {error} <button onClick={() => void refresh()}>Retry</button>
        </p>
      )}
      <div className="flex min-h-[42px] items-center justify-between gap-4 max-[740px]:grid max-[740px]:gap-[10px]">
        <label className="block w-[min(100%,340px)] max-[740px]:w-full">
          <input
            className="!min-h-10 w-full"
            type="search"
            aria-label="Search projects"
            placeholder="Search projects…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <span className="text-[11px] text-ownlayer-muted">
          {
            projects.filter((project) => project.name.toLowerCase().includes(search.trim().toLowerCase()))
              .length
          }{" "}
          projects
        </span>
      </div>
      {!loading && !error && !projects.length && (
        <div className="w-[min(100%,360px)] min-h-[76px] rounded-lg border border-ownlayer-border bg-ownlayer-surface p-[14px]">
          <h2 className="m-0 overflow-hidden text-ellipsis whitespace-nowrap text-[17px] font-semibold">
            No projects yet
          </h2>
          <p className="mt-[7px] text-[11px] leading-[1.5] text-ownlayer-muted">
            Create a project to connect a repository and configure customer-owned infrastructure.
          </p>
        </div>
      )}
      <div className="grid min-w-0 grid-cols-3 items-start gap-5 max-[1000px]:grid-cols-2 max-[740px]:grid-cols-1">
        {projects
          .filter((project) => project.name.toLowerCase().includes(search.trim().toLowerCase()))
          .map((project) => {
            const projectRole = getProjectRole(project.project_id, principal);
            const organizationRole = organizations.find(
              (org) => org.organization_id === project.organization_id,
            )?.role;
            return (
              <Link
                className="grid min-w-0 min-h-[190px] grid-cols-[48px_minmax(0,1fr)] content-start gap-3 rounded-lg border border-ownlayer-border bg-ownlayer-surface px-[19px] pb-[9px] pt-[19px] transition-colors hover:border-ownlayer-brand hover:bg-ownlayer-surface-raised"
                key={project.project_id}
                href={`/dashboard/projects/${project.project_id}`}
              >
                <span
                  className="grid min-w-0 size-12 place-items-center rounded-[10px] bg-ownlayer-brand-subtle text-ownlayer-brand"
                  aria-hidden="true"
                >
                  <svg className="size-[19px] fill-none stroke-current stroke-[1.8]" viewBox="0 0 24 24">
                    <rect x="3" y="3" width="8" height="8" rx="1" />
                    <rect x="13" y="3" width="8" height="8" rx="1" />
                    <rect x="3" y="13" width="8" height="8" rx="1" />
                    <rect x="13" y="13" width="8" height="8" rx="1" />
                  </svg>
                </span>
                <span className="grid min-h-[52px] min-w-0 content-center gap-1 text-ownlayer-text">
                  <h2 className="m-0 overflow-hidden text-ellipsis whitespace-nowrap text-[17px] font-semibold">
                    {project.name}
                  </h2>
                  <small className="text-[13px] text-ownlayer-muted">
                    {organizations.find((org) => org.organization_id === project.organization_id)?.name ??
                      "Workspace"}
                  </small>
                </span>
                <div className="col-span-full h-px bg-ownlayer-border" aria-hidden="true" />
                <div className="col-span-full flex min-h-[30px] items-center justify-between gap-[10px] text-[13px] text-ownlayer-muted">
                  <span className="flex items-center gap-2">
                    <span className="nav-icon icon-environments size-[14px]" aria-hidden="true" />
                    {project.environments.length} environment{project.environments.length === 1 ? "" : "s"}
                  </span>
                  <span className="rounded-md bg-ownlayer-surface-raised px-2 py-[5px] text-[11px] capitalize">
                    {projectRole ??
                      (organizationRole === "owner" || organizationRole === "admin"
                        ? `Org ${organizationRole}`
                        : "Project access")}
                  </span>
                </div>
                <span className="col-span-full mt-[13px] flex min-h-[30px] items-center justify-between gap-2 text-[13px] text-ownlayer-brand">
                  Open project{" "}
                  <span className="text-ownlayer-brand" aria-hidden="true">
                    →
                  </span>
                </span>
              </Link>
            );
          })}
      </div>
    </div>
  );
}
