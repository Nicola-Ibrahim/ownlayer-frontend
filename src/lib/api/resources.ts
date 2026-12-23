import { api } from "@/lib/api/client";
import type {
  AcceptedResourceOperation,
  ConnectionDetails,
  Resource,
  ResourceCatalog,
  ResourceRequest,
} from "@/lib/api/contracts";
import type { Page } from "@/lib/api/pagination";

export const getResourceCatalog = (projectId: string, signal?: AbortSignal) =>
  api<ResourceCatalog>(`projects/${encodeURIComponent(projectId)}/catalog`, { signal });

export const listResources = (projectId: string, cursor?: string | null, signal?: AbortSignal) => {
  const query = new URLSearchParams({ limit: "25" });
  if (cursor) query.set("cursor", cursor);
  return api<Page<Resource>>(`projects/${projectId}/resources?${query}`, { signal });
};

export const requestResource = (projectId: string, idempotencyKey: string, request: ResourceRequest) =>
  api<AcceptedResourceOperation>(`projects/${projectId}/resources`, {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(request),
  });

export const getResource = (projectId: string, resourceId: string, signal?: AbortSignal) =>
  api<Resource>(`projects/${encodeURIComponent(projectId)}/resources/${encodeURIComponent(resourceId)}`, {
    signal,
  });

export const getResourceConnection = (projectId: string, resourceId: string, signal?: AbortSignal) =>
  api<ConnectionDetails>(
    `projects/${encodeURIComponent(projectId)}/resources/${encodeURIComponent(resourceId)}/connection`,
    {
      method: "POST",
      signal,
    },
  );

export const renewResource = (
  projectId: string,
  resourceId: string,
  expectedRevision: number,
  expiresAt: string,
  signal?: AbortSignal,
) =>
  api<Resource>(
    `projects/${encodeURIComponent(projectId)}/resources/${encodeURIComponent(resourceId)}/renew`,
    {
      method: "POST",
      body: JSON.stringify({ expected_revision: expectedRevision, expires_at: expiresAt }),
      signal,
    },
  );

export const deleteResource = (projectId: string, resourceId: string) =>
  api<AcceptedResourceOperation>(
    `projects/${encodeURIComponent(projectId)}/resources/${encodeURIComponent(resourceId)}`,
    { method: "DELETE" },
  );
