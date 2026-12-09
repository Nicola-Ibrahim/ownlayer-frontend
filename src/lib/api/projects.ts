import { api } from "@/lib/api/client";
import type { BrowserEnvelope, Project } from "@/lib/api/contracts";

export const listProjects = (signal?: AbortSignal) => api<Project[]>("projects", { signal });
export const selectProject = (projectId: string, signal?: AbortSignal) =>
  api<BrowserEnvelope>("auth/project", {
    method: "POST",
    body: JSON.stringify({ project_id: projectId }),
    signal,
  });
export const getProject = (projectId: string, signal?: AbortSignal) =>
  api<Project>(`projects/${encodeURIComponent(projectId)}`, { signal });
export const updateProject = (projectId: string, name: string, signal?: AbortSignal) =>
  api<Project>(`projects/${encodeURIComponent(projectId)}`, {
    method: "PUT",
    body: JSON.stringify({ name }),
    signal,
  });
