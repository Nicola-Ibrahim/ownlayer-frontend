import { api } from "@/lib/api/client";
import { streamEnvironmentInstanceEvents } from "@/lib/api/events";
import type { OperationEvent } from "@/lib/api/events";

export type EnvironmentInstance = {
  id: string;
  project_id: string;
  definition_id: string;
  owner_id: string;
  source_repository_id: string | null;
  source_revision: string | null;
  build_id: string | null;
  build_ready: boolean;
  pull_request_number: number | null;
  database_version: string | null;
  resource_ids: string[];
  deployment_ids: string[];
  status: "requested" | "building" | "preparing" | "ready" | "failed" | "deleting" | "deleted";
  generation: number;
  created_at: string;
  expires_at: string;
  completed_at: string | null;
  cleanup_requested_at: string | null;
  failure_code: string | null;
};

export type EnvironmentInstancePage = {
  items: EnvironmentInstance[];
  next_cursor: string | null;
};

export const listEnvironmentInstances = (projectId: string, cursor?: string | null, signal?: AbortSignal) => {
  const query = new URLSearchParams({ limit: "100" });
  if (cursor) query.set("cursor", cursor);
  return api<EnvironmentInstancePage>(
    `projects/${encodeURIComponent(projectId)}/environment-instances?${query}`,
    { signal },
  );
};

export const getEnvironmentInstance = (projectId: string, instanceId: string, signal?: AbortSignal) =>
  api<EnvironmentInstance>(
    `projects/${encodeURIComponent(projectId)}/environment-instances/${encodeURIComponent(instanceId)}`,
    { signal },
  );

export const environmentInstanceEventsUrl = (projectId: string, instanceId: string) =>
  `/api/v1/projects/${encodeURIComponent(projectId)}/environment-instances/${encodeURIComponent(instanceId)}/events`;

export const streamEnvironmentInstance = (
  eventsUrl: string,
  signal: AbortSignal,
  onEvent: (event: OperationEvent) => void,
  lastEventId?: string,
  onOpen?: () => void,
) => streamEnvironmentInstanceEvents(eventsUrl, signal, onEvent, lastEventId, onOpen);
