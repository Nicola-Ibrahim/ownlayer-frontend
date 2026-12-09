import { api } from "@/lib/api/client";
import type { AcceptedWork, ConnectionDetails, Operation, Resource, ResourceOption } from "@/lib/api/contracts";
import type { Page } from "@/lib/api/pagination";

export const getResourceCatalog = (projectId: string, signal?: AbortSignal) =>
  api<{ templates: ResourceOption[] }>(`projects/${projectId}/catalog`, { signal });

export const listResources = (projectId: string, cursor?: string | null, signal?: AbortSignal) => {
  const query = new URLSearchParams({ limit: "25" });
  if (cursor) query.set("cursor", cursor);
  return api<Page<Resource>>(`projects/${projectId}/resources?${query}`, { signal });
};

export const requestResource = (projectId: string, idempotencyKey: string, body: string) =>
  api<AcceptedWork>(`projects/${projectId}/resources`, { method: "POST", headers: { "Idempotency-Key": idempotencyKey }, body });

export const getResource = (resourceId: string, signal?: AbortSignal) =>
  api<Resource>(`resources/${encodeURIComponent(resourceId)}`, { signal });

export const getResourceOperation = (operationId: string, signal?: AbortSignal) =>
  api<Operation>(`operations/${encodeURIComponent(operationId)}`, { signal });

export const getResourceConnection = (resourceId: string) =>
  api<ConnectionDetails>(`resources/${encodeURIComponent(resourceId)}/connection`, { method: "POST", body: "{}" });

export const renewResource = (resourceId: string, expectedRevision: number, expiresAt: string) =>
  api<AcceptedWork>(`resources/${encodeURIComponent(resourceId)}/renew`, { method: "POST", body: JSON.stringify({ expected_revision: expectedRevision, expires_at: expiresAt }) });

export const deleteResource = (resourceId: string) =>
  api<AcceptedWork>(`resources/${encodeURIComponent(resourceId)}`, { method: "DELETE" });
