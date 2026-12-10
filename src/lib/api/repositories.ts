import { api } from "@/lib/api/client";
import type { ProjectRepository } from "@/lib/api/contracts";

export const listRepositories = (projectId: string, signal?: AbortSignal) =>
  api<ProjectRepository[]>(`projects/${projectId}/repositories`, { signal });

export const getRepository = (projectId: string, repositoryId: string, signal?: AbortSignal) =>
  api<ProjectRepository>(`projects/${projectId}/repositories/${encodeURIComponent(repositoryId)}`, {
    signal,
  });

export type RepositoryMember = { user_id: string; role: "editor" | "viewer" };

export const listRepositoryMembers = (projectId: string, repositoryId: string, signal?: AbortSignal) =>
  api<RepositoryMember[]>(`projects/${projectId}/repositories/${repositoryId}/members`, { signal });

export const setRepositoryMember = (
  projectId: string,
  repositoryId: string,
  userId: string,
  role: RepositoryMember["role"],
) =>
  api(`projects/${projectId}/repositories/${repositoryId}/members/${encodeURIComponent(userId)}`, {
    method: "PUT",
    body: JSON.stringify({ role }),
  });

export const removeRepositoryMember = (projectId: string, repositoryId: string, userId: string) =>
  api(`projects/${projectId}/repositories/${repositoryId}/members/${encodeURIComponent(userId)}`, {
    method: "DELETE",
  });
