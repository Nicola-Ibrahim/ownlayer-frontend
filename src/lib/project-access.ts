import type { BrowserPrincipal, Project } from "@/lib/api/contracts";

export function getProjectRole(
  projectId: string | null | undefined,
  principal: Pick<BrowserPrincipal, "memberships"> | null,
) {
  if (!projectId || !principal) return null;
  return principal.memberships.find((membership) => membership.project_id === projectId)?.role ?? null;
}

/** UI affordance only. The backend remains authoritative for every operation. */
export function hasProjectAdminAccess(
  project: Pick<Project, "project_id" | "organization_id"> | null,
  principal: Pick<BrowserPrincipal, "memberships"> | null,
) {
  return getProjectRole(project?.project_id, principal) === "admin";
}

export function canRequestProjectResources(
  project: Pick<Project, "project_id" | "organization_id"> | null,
  principal: Pick<BrowserPrincipal, "memberships"> | null,
) {
  const role = getProjectRole(project?.project_id, principal);
  return role === "admin" || role === "developer";
}
