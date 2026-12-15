import { api } from "@/lib/api/client";
import type { Environment, Project } from "@/lib/api/contracts";

export const listProjects = (signal?: AbortSignal) => api<Project[]>("projects", { signal });
export const getProject = (projectId: string, signal?: AbortSignal) =>
  api<Project>(`projects/${encodeURIComponent(projectId)}`, { signal });
export const updateProject = (projectId: string, name: string, signal?: AbortSignal) =>
  api<Project>(`projects/${encodeURIComponent(projectId)}`, {
    method: "PUT",
    body: JSON.stringify({ name }),
    signal,
  });

export const createProjectEnvironment = (
  projectId: string,
  body: { name: string; lifetime: "ephemeral" | "persistent"; maximum_lifetime_seconds: number | null },
  signal?: AbortSignal,
) =>
  api<Environment>(`projects/${encodeURIComponent(projectId)}/environments`, {
    method: "POST",
    body: JSON.stringify(body),
    signal,
  });

export const updateEnvironmentPolicy = (
  projectId: string,
  environmentId: string,
  body: { lifetime: "ephemeral" | "persistent"; maximum_lifetime_seconds: number | null },
  signal?: AbortSignal,
) =>
  api(`projects/${encodeURIComponent(projectId)}/environments/${encodeURIComponent(environmentId)}/policy`, {
    method: "PUT",
    body: JSON.stringify(body),
    signal,
  });
