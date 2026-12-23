import { api } from "@/lib/api/client";
import type { ProjectRepository } from "@/lib/api/contracts";

export const listRepositories = (projectId: string, signal?: AbortSignal) =>
  api<ProjectRepository[]>(`projects/${projectId}/repositories`, { signal });

export const getRepository = (projectId: string, repositoryId: string, signal?: AbortSignal) =>
  api<ProjectRepository>(`projects/${projectId}/repositories/${encodeURIComponent(repositoryId)}`, {
    signal,
  });

export type RepositoryMember = { user_id: string; role: "editor" | "viewer" };

export type SourceImportWarning =
  | "environment_file"
  | "private_key_or_certificate"
  | "database_or_dump_file"
  | "credential_named_file"
  | "local_development_artifact"
  | "repository_metadata"
  | "ci_workflow";

export type SourceImportFile = {
  path: string;
  size_bytes: number;
  sha256: string;
  warnings: SourceImportWarning[];
};

export type SourceImportReview = {
  import_id: string;
  archive_sha256: string;
  expanded_size_bytes: number;
  files: SourceImportFile[];
  warning: string;
};

export type PublishedSourceImport = ProjectRepository & { import_id: string };

export const MAX_SOURCE_ARCHIVE_BYTES = 50_000_000;

export const reviewSourceImport = (
  projectId: string,
  connectorId: string,
  archive: Blob,
  signal?: AbortSignal,
) =>
  api<SourceImportReview>(
    `projects/${encodeURIComponent(projectId)}/connectors/${encodeURIComponent(connectorId)}/source-import/review`,
    { method: "POST", headers: { "Content-Type": "application/zip" }, body: archive, signal },
  );

export const publishSourceImport = (
  projectId: string,
  connectorId: string,
  archive: Blob,
  input: {
    importId: string;
    archiveSha256: string;
    repositoryName: string;
    description?: string;
    excludePaths: string[];
    approvedWarningPaths: string[];
  },
  signal?: AbortSignal,
) => {
  const query = new URLSearchParams({
    import_id: input.importId,
    archive_sha256: input.archiveSha256,
    repository_name: input.repositoryName,
  });
  if (input.description) query.set("description", input.description);
  for (const path of input.excludePaths) query.append("exclude_path", path);
  for (const path of input.approvedWarningPaths) query.append("approve_warning_path", path);
  return api<PublishedSourceImport>(
    `projects/${encodeURIComponent(projectId)}/connectors/${encodeURIComponent(connectorId)}/source-import/publish?${query.toString()}`,
    { method: "POST", headers: { "Content-Type": "application/zip" }, body: archive, signal },
  );
};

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

export type SourceInspection = {
  commit_sha: string;
  archive_sha256: string;
  expanded_size_bytes: number;
  application_type: string;
  detected_frameworks: string[];
  dockerfile_paths: string[];
  dependency_manifest_paths: string[];
  ci_workflow_paths: string[];
  deployment_configuration_paths: string[];
  warnings: string[];
  path_lists_truncated: boolean;
  manifest_scan_limited: boolean;
  application_module: string | null;
  dependency_manifest_path: string | null;
};

export type SourcePreparation = {
  preparation_id: string;
  project_id: string;
  repository_id: string;
  requested_ref: string;
  status: "pending" | "running" | "succeeded" | "failed" | "cancelled";
  generation: number;
  attempts: number;
  created_at: string;
  completed_at: string | null;
  failure_code: string | null;
  events_url?: string;
  status_url?: string;
  inspection: SourceInspection | null;
  application_module: string | null;
  dependency_manifest_path: string | null;
};

export const requestSourcePreparation = (
  projectId: string,
  repositoryId: string,
  body: { ref: string; application_module?: string; dependency_manifest_path?: string },
) =>
  api<SourcePreparation>(`projects/${encodeURIComponent(projectId)}/source-preparations`, {
    method: "POST",
    body: JSON.stringify({ ...body, repository_id: repositoryId }),
  });

export const getSourcePreparation = (projectId: string, preparationId: string, signal?: AbortSignal) =>
  api<SourcePreparation>(
    `projects/${encodeURIComponent(projectId)}/source-preparations/${encodeURIComponent(preparationId)}`,
    { signal },
  );

export type ProjectOnboarding = {
  project_id: string;
  stage: string;
  revision: number;
  source_preparation_id: string | null;
  source_commit_sha: string | null;
  blueprint_id: string | null;
  blueprint_version: string | null;
  service_id: string | null;
  development_environment_id: string | null;
  production_environment_id: string | null;
  development_server_id: string | null;
  production_server_id: string | null;
  development_domain: string | null;
  production_domain: string | null;
  configuration_pull_request_number: number | null;
  configuration_branch: string | null;
  configuration_pull_request_url: string | null;
  configuration_head_commit_sha: string | null;
  completed_at: string | null;
  completion_deployment_id: string | null;
  development_server_configuration_operation_id: string | null;
  development_server_configuration_status: string | null;
  production_server_configuration_operation_id: string | null;
  production_server_configuration_status: string | null;
};

export const getProjectOnboarding = (projectId: string, signal?: AbortSignal) =>
  api<ProjectOnboarding>(`projects/${encodeURIComponent(projectId)}/onboarding`, { signal });
