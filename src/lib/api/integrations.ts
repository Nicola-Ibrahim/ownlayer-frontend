import { api } from "@/lib/api/client";
import type { AvailableRepository, ProjectConnector } from "@/lib/api/contracts";

export const listConnectors = (projectId: string, signal?: AbortSignal) =>
  api<ProjectConnector[]>(`projects/${projectId}/connectors`, { signal });

export const startGithubAuthorization = (projectId: string, signal?: AbortSignal) =>
  api<{ authorization_url: string }>(
    `projects/${encodeURIComponent(projectId)}/connectors/github/authorization`,
    {
      method: "POST",
      signal,
    },
  );

export const disconnectConnector = (projectId: string, connectorId: string) =>
  api(`projects/${projectId}/connectors/${connectorId}`, { method: "DELETE" });

export const listAvailableRepositories = (projectId: string, connectorId: string) =>
  api<AvailableRepository[]>(
    `projects/${encodeURIComponent(projectId)}/connectors/${encodeURIComponent(connectorId)}/repositories/available`,
  );

export const connectProjectRepository = (
  projectId: string,
  connectorId: string,
  providerRepositoryId: string,
) =>
  api(`projects/${projectId}/repositories`, {
    method: "POST",
    body: JSON.stringify({ connector_id: connectorId, provider_repository_id: providerRepositoryId }),
  });

export const disconnectProjectRepository = (projectId: string, repositoryId: string) =>
  api(`projects/${projectId}/repositories/${repositoryId}`, { method: "DELETE" });
