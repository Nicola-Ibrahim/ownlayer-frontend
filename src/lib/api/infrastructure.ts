import { api } from "@/lib/api/client";

export type ServerInspection = {
  address: string;
  operating_system: string;
  distribution: string;
  os_version: string;
  architecture: string;
  cpu_count: number;
  memory_bytes: number;
  available_storage_bytes: number;
  docker_version: string | null;
};

export type CustomerServer = {
  server_id: string;
  organization_id: string;
  name: string;
  hostname: string;
  port: number;
  username: string;
  host_key_fingerprint: string;
  status: "pending_verification" | "verified" | "disconnected";
  version: number;
  created_at: string;
  verified_at: string | null;
  inspection: ServerInspection | null;
};

export type ServerOperation = {
  operation_id: string;
  organization_id: string;
  server_id: string;
  status: "pending" | "running" | "succeeded" | "failed" | "cancelled";
  attempts: number;
  created_at: string;
  completed_at: string | null;
  error_code: string | null;
};

const organizationPath = (organizationId: string) =>
  `organizations/${encodeURIComponent(organizationId)}/servers`;

export const listCustomerServers = (organizationId: string, signal?: AbortSignal) =>
  api<CustomerServer[]>(organizationPath(organizationId), { signal });

export const registerCustomerServer = (
  organizationId: string,
  body: {
    name: string;
    hostname: string;
    port: number;
    username: string;
    host_key_fingerprint: string;
    private_key: string;
  },
  signal?: AbortSignal,
) =>
  api<CustomerServer>(organizationPath(organizationId), {
    method: "POST",
    body: JSON.stringify(body),
    signal,
  });

export const requestServerVerification = (organizationId: string, serverId: string) =>
  api<ServerOperation>(`${organizationPath(organizationId)}/${encodeURIComponent(serverId)}/verify`, {
    method: "POST",
  });

export const getServerVerification = (organizationId: string, serverId: string, signal?: AbortSignal) =>
  api<ServerOperation>(`${organizationPath(organizationId)}/${encodeURIComponent(serverId)}/verification`, {
    signal,
  });

export const requestServerConfiguration = (organizationId: string, serverId: string) =>
  api<ServerOperation>(`${organizationPath(organizationId)}/${encodeURIComponent(serverId)}/configure`, {
    method: "POST",
  });

export const getServerConfiguration = (organizationId: string, serverId: string, signal?: AbortSignal) =>
  api<ServerOperation>(`${organizationPath(organizationId)}/${encodeURIComponent(serverId)}/configuration`, {
    signal,
  });
