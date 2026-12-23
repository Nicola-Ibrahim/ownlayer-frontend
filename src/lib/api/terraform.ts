import { api } from "@/lib/api/client";
import { streamTerraformRunEvents as streamEvents } from "@/lib/api/events";
import type { OperationEvent } from "@/lib/api/events";

export type TerraformStack = {
  stack_id: string;
  organization_id: string;
  connection_id: string;
  name: string;
  blueprint: string;
  blueprint_version: string;
  status: "ready" | "applying" | "failed" | "disconnected";
  revision: number;
  version: number;
  created_at: string;
  updated_at: string;
};

export type TerraformRun = {
  run_id: string;
  organization_id: string;
  stack_id: string;
  stack_revision: number;
  status: "pending" | "running" | "planned" | "approved" | "applying" | "succeeded" | "failed" | "stale";
  attempts: number;
  created_at: string;
  updated_at: string;
  deadline_at: string;
  plan_digest: string | null;
  plan_summary: string[] | null;
  approved_by: string | null;
  approved_at: string | null;
  outputs: Record<string, string> | null;
  completed_at: string | null;
  error_code: string | null;
  status_url?: string;
  events_url?: string;
};

export type VerifiedAwsConnection = {
  connection_id: string;
  organization_id: string;
  account_id: string;
  role_arn: string;
  region: string;
  state_bucket: string;
  state_key_prefix: string;
  verified_at: string;
  version: number;
};

const organizationPath = (organizationId: string) => `organizations/${encodeURIComponent(organizationId)}`;
const stackPath = (organizationId: string, stackId: string) =>
  `${organizationPath(organizationId)}/terraform-stacks/${encodeURIComponent(stackId)}`;

export const connectAwsAccount = (
  organizationId: string,
  body: {
    role_arn: string;
    external_id: string;
    region: string;
    state_bucket: string;
    state_key_prefix: string;
  },
  signal?: AbortSignal,
) =>
  api<VerifiedAwsConnection>(`${organizationPath(organizationId)}/aws-connections`, {
    method: "POST",
    body: JSON.stringify(body),
    signal,
  });

export const listTerraformStacks = (organizationId: string, signal?: AbortSignal) =>
  api<{ items: TerraformStack[] }>(`${organizationPath(organizationId)}/terraform-stacks`, { signal });

export const createTerraformStack = (
  organizationId: string,
  body: {
    connection_id: string;
    name: string;
    ssh_public_key: string;
    management_cidr: string;
    network_cidr: string;
    instance_type: string;
    database_storage_gib: number;
  },
  signal?: AbortSignal,
) =>
  api<TerraformStack>(`${organizationPath(organizationId)}/terraform-stacks`, {
    method: "POST",
    body: JSON.stringify(body),
    signal,
  });

export const disconnectTerraformStack = (organizationId: string, stackId: string, signal?: AbortSignal) =>
  api<TerraformStack>(stackPath(organizationId, stackId), { method: "DELETE", signal });

export const requestTerraformPlan = (organizationId: string, stackId: string, signal?: AbortSignal) =>
  api<TerraformRun>(`${stackPath(organizationId, stackId)}/plans`, { method: "POST", body: "{}", signal });

export const listTerraformRuns = (organizationId: string, stackId: string, signal?: AbortSignal) =>
  api<{ items: TerraformRun[] }>(`${stackPath(organizationId, stackId)}/runs`, { signal });

export const getTerraformRun = (
  organizationId: string,
  stackId: string,
  runId: string,
  signal?: AbortSignal,
) => api<TerraformRun>(`${stackPath(organizationId, stackId)}/runs/${encodeURIComponent(runId)}`, { signal });

export const terraformRunEventsUrl = (organizationId: string, stackId: string, runId: string) =>
  `/api/v1/${stackPath(organizationId, stackId)}/runs/${encodeURIComponent(runId)}/events`;

export const streamTerraformRun = (
  eventsUrl: string,
  signal: AbortSignal,
  onEvent: (event: OperationEvent) => void,
  lastEventId?: string,
) => streamEvents(eventsUrl, signal, onEvent, lastEventId);

export const approveTerraformPlan = (
  organizationId: string,
  stackId: string,
  runId: string,
  planDigest: string,
  signal?: AbortSignal,
) =>
  api<TerraformRun>(`${stackPath(organizationId, stackId)}/runs/${encodeURIComponent(runId)}/approve`, {
    method: "POST",
    body: JSON.stringify({ plan_digest: planDigest, acknowledge_customer_cloud_costs: true }),
    signal,
  });
