import { api } from "@/lib/api/client";
import type {
  BrowserEnvelope,
  BrowserIdentity,
  CreatedOrganization,
  CreatedProject,
  Organization,
} from "@/lib/api/contracts";

export type Profile = { user_id: string; username: string; display_name: string | null };
export type BrowserSession = {
  session_id: string;
  current: boolean;
  created_at: string;
  last_seen_at: string;
  idle_expires_at: string;
  absolute_expires_at: string;
};
export type LogoutAllSessionsResult = { revoked: number };
export type ProjectMember = {
  user_id: string;
  username: string;
  role: "admin" | "developer";
  is_active: boolean;
};
export type OrganizationMember = { user_id: string; role: "owner" | "admin" | "member" };
export type OrganizationInvitation = {
  invitation_id: string;
  organization_id: string;
  role: "admin" | "member";
  expires_at: string;
};
type IdentityPage<T> = { items: T[]; next_cursor: string | null };

const cursorQuery = (cursor?: string | null) => {
  const query = new URLSearchParams();
  if (cursor) query.set("cursor", cursor);
  return query.size ? `?${query}` : "";
};

export const getBrowserSession = (signal?: AbortSignal) =>
  api<{ principal: BrowserIdentity }>("me/browser", { signal });
export const bootstrapCsrf = (signal?: AbortSignal) =>
  api<BrowserEnvelope>("me/browser/csrf", { method: "POST", signal });
export const login = (userName: string, password: string, signal?: AbortSignal) =>
  api<BrowserEnvelope>("auth/login", {
    method: "POST",
    body: JSON.stringify({ username: userName, password }),
    signal,
  });
export const acceptBetaInvitation = (secret: string, password: string, signal?: AbortSignal) =>
  api<{ user_id: string; username: string }>("auth/beta-invitations/accept", {
    method: "POST",
    body: JSON.stringify({ secret, password }),
    signal,
  });
export const logout = (signal?: AbortSignal) => api<void>("auth/logout", { method: "POST", signal });
export const getProfile = (signal?: AbortSignal) => api<Profile>("me/profile", { signal });
export const updateProfile = (displayName: string | null, signal?: AbortSignal) =>
  api<Profile>("me/profile", {
    method: "PATCH",
    body: JSON.stringify({ display_name: displayName }),
    signal,
  });
export const listBrowserSessions = (cursor?: string | null, signal?: AbortSignal) =>
  api<IdentityPage<BrowserSession>>(`me/sessions${cursorQuery(cursor)}`, { signal });
export const revokeBrowserSession = (id: string, signal?: AbortSignal) =>
  api<void>(`me/sessions/${encodeURIComponent(id)}`, { method: "DELETE", signal });
export const logoutAllSessions = (signal?: AbortSignal) =>
  api<LogoutAllSessionsResult>("auth/logout-all", { method: "POST", signal });
export const changePassword = (currentPassword: string, newPassword: string, signal?: AbortSignal) =>
  api<void>("me/password", {
    method: "POST",
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
    signal,
  });
export const listProjectMembers = (projectId: string, signal?: AbortSignal) =>
  api<ProjectMember[]>(`projects/${encodeURIComponent(projectId)}/members`, { signal });

export const listOrganizations = (signal?: AbortSignal) => api<Organization[]>("organizations", { signal });
export const listOrganizationMembers = (organizationId: string, signal?: AbortSignal) =>
  api<OrganizationMember[]>(`organizations/${encodeURIComponent(organizationId)}/members`, { signal });
export const inviteOrganizationMember = (
  organizationId: string,
  userId: string,
  role: "admin" | "member" = "member",
  signal?: AbortSignal,
) =>
  api<OrganizationInvitation>(`organizations/${encodeURIComponent(organizationId)}/invitations`, {
    method: "POST",
    body: JSON.stringify({ user_id: userId, role }),
    signal,
  });
export const listMyOrganizationInvitations = (signal?: AbortSignal) =>
  api<OrganizationInvitation[]>("organization-invitations", { signal });
export const acceptOrganizationInvitation = (invitationId: string, signal?: AbortSignal) =>
  api<{ organization_id: string; user_id: string; role: "admin" | "member" }>(
    `organization-invitations/${encodeURIComponent(invitationId)}/accept`,
    { method: "POST", signal },
  );

export const createOrganization = (name: string, signal?: AbortSignal) =>
  api<CreatedOrganization>("organizations", {
    method: "POST",
    body: JSON.stringify({ name }),
    signal,
  });

export const createOrganizationProject = (organizationId: string, name: string, signal?: AbortSignal) =>
  api<CreatedProject>(`organizations/${encodeURIComponent(organizationId)}/projects`, {
    method: "POST",
    body: JSON.stringify({ name }),
    signal,
  });
export const setProjectMemberRole = (
  projectId: string,
  userId: string,
  role: ProjectMember["role"],
  signal?: AbortSignal,
) =>
  api<void>(`projects/${encodeURIComponent(projectId)}/members/${encodeURIComponent(userId)}`, {
    method: "PUT",
    body: JSON.stringify({ role }),
    signal,
  });
export const removeProjectMember = (projectId: string, userId: string, signal?: AbortSignal) =>
  api<void>(`projects/${encodeURIComponent(projectId)}/members/${encodeURIComponent(userId)}`, {
    method: "DELETE",
    signal,
  });
