import { api } from "@/lib/api/client";

export type DeploymentSpecification = {
  service_name: string;
  dockerfile: string;
  build_context: string;
  port: number;
  health_check: { path: string; timeout_seconds: number };
  resources: { cpu_millis: number; memory_bytes: number };
  dependencies: { kind: "postgres"; version: string }[];
  environment: { name: string; public_value?: string; secret_reference?: { id: string } }[];
  preview_enabled: boolean;
  preview_lifetime_hours: number | null;
  target_id: string | null;
};

export type ProjectService = {
  service_id: string;
  project_id: string;
  source_repository_id: string;
  configuration_revision: number;
  specification: DeploymentSpecification;
  active_releases: { environment_id: string; deployment_id: string; activated_at: string }[];
};

export const listProjectServices = (projectId: string, signal?: AbortSignal) =>
  api<ProjectService[]>(`projects/${encodeURIComponent(projectId)}/services`, { signal });

export const createProjectService = (
  projectId: string,
  sourceRepositoryId: string,
  specification: DeploymentSpecification,
  signal?: AbortSignal,
) =>
  api<ProjectService>(`projects/${encodeURIComponent(projectId)}/services`, {
    method: "POST",
    body: JSON.stringify({ source_repository_id: sourceRepositoryId, specification }),
    signal,
  });
