import { api } from "@/lib/api/client";
import type { Workflow } from "@/lib/api/contracts";

export type RepositoryMember = { user_id: string; role: "editor" | "viewer" };

export const listRepositoryMembers = (projectId: string, repositoryId: string) =>
  api<RepositoryMember[]>(`projects/${projectId}/repositories/${repositoryId}/members`);

export const setRepositoryMember = (projectId: string, repositoryId: string, userId: string, role: RepositoryMember["role"]) =>
  api(`projects/${projectId}/repositories/${repositoryId}/members/${encodeURIComponent(userId)}`, { method: "PUT", body: JSON.stringify({ role }) });

export const removeRepositoryMember = (projectId: string, repositoryId: string, userId: string) =>
  api(`projects/${projectId}/repositories/${repositoryId}/members/${encodeURIComponent(userId)}`, { method: "DELETE" });

export const listRepositoryWorkflows = (projectId: string, repositoryId: string) =>
  api<Workflow[]>(`projects/${projectId}/repositories/${repositoryId}/workflows`);
