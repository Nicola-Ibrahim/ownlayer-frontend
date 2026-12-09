import { api } from "@/lib/api/client";
import type { BrowserEnvelope } from "@/lib/api/contracts";

export type Profile = { user_id: string; user_name: string; display_name: string | null };
export type SecurityEvent = { id: string; action: string; outcome: string; created_at: string };
export type ApiToken = {
  id: string;
  name: string;
  project_id: string;
  scopes: string[];
  expires_at: string;
  revoked_at: string | null;
};
export type CreatedApiToken = ApiToken & { secret: string };
export type BrowserSession = {
  session_id: string;
  current: boolean;
  created_at: string;
  last_seen_at: string;
  idle_expires_at: string;
  absolute_expires_at: string;
};
export type ProjectMember = {
  user_id: string;
  user_name: string;
  role: "admin" | "developer";
  active: boolean;
};
type IdentityPage<T> = { items: T[]; next_cursor: string | null };

const cursorQuery = (cursor?: string | null) => {
  const query = new URLSearchParams();
  if (cursor) query.set("cursor", cursor);
  return query.size ? `?${query}` : "";
};

export const getBrowserSession = (signal?: AbortSignal) => api<BrowserEnvelope>("me/browser", { signal });
export const bootstrapCsrf = (signal?: AbortSignal) =>
  api<BrowserEnvelope>("me/browser/csrf", { method: "POST", body: "{}", signal });
export const login = (userName: string, password: string, signal?: AbortSignal) =>
  api<BrowserEnvelope>("auth/login", {
    method: "POST",
    body: JSON.stringify({ user_name: userName, password }),
    signal,
  });
export const logout = (signal?: AbortSignal) =>
  api<void>("auth/logout", { method: "POST", body: "{}", signal });
export const getProfile = (signal?: AbortSignal) => api<Profile>("me/profile", { signal });
export const updateProfile = (displayName: string | null, signal?: AbortSignal) =>
  api<Profile>("me/profile", {
    method: "PATCH",
    body: JSON.stringify({ display_name: displayName }),
    signal,
  });
export const listSecurityHistory = (cursor?: string | null, signal?: AbortSignal) =>
  api<IdentityPage<SecurityEvent>>(`me/security-history${cursorQuery(cursor)}`, { signal });
export const listApiTokens = (cursor?: string | null, signal?: AbortSignal) =>
  api<IdentityPage<ApiToken>>(`me/tokens${cursorQuery(cursor)}`, { signal });
export const createApiToken = (
  body: { name: string; scopes: string[]; hours: number },
  signal?: AbortSignal,
) => api<CreatedApiToken>("me/tokens", { method: "POST", body: JSON.stringify(body), signal });
export const rotateApiToken = (id: string, signal?: AbortSignal) =>
  api<CreatedApiToken>(`me/tokens/${encodeURIComponent(id)}/rotate`, { method: "POST", body: "{}", signal });
export const revokeApiToken = (id: string, signal?: AbortSignal) =>
  api<void>(`me/tokens/${encodeURIComponent(id)}`, { method: "DELETE", signal });
export const listBrowserSessions = (cursor?: string | null, signal?: AbortSignal) =>
  api<IdentityPage<BrowserSession>>(`me/sessions${cursorQuery(cursor)}`, { signal });
export const revokeBrowserSession = (id: string, signal?: AbortSignal) =>
  api<void>(`me/sessions/${encodeURIComponent(id)}`, { method: "DELETE", signal });
export const logoutAllSessions = (signal?: AbortSignal) =>
  api<void>("auth/logout-all", { method: "POST", body: "{}", signal });
export const changePassword = (currentPassword: string, newPassword: string, signal?: AbortSignal) =>
  api<void>("me/password", {
    method: "POST",
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
    signal,
  });
export const listProjectMembers = (projectId: string, signal?: AbortSignal) =>
  api<ProjectMember[]>(`projects/${encodeURIComponent(projectId)}/members`, { signal });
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
