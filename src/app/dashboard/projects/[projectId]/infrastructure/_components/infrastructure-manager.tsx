"use client";

import { alertClassName, noticeClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { isStaleRequest } from "@/lib/api/client";
import {
  getServerConfiguration,
  getServerVerification,
  listCustomerServers,
  serverOperationEventsUrl,
  streamServerOperation,
} from "@/lib/api/infrastructure";
import type { CustomerServer, ServerOperation } from "@/lib/api/infrastructure";
import type { EventFollower } from "../../delivery/_components/use-event-followers";
import { useEventFollowers } from "../../delivery/_components/use-event-followers";
import { useWorkspace } from "@/providers/workspace-provider";
import { TerraformManager } from "./terraform-manager";

type OperationKind = "verification" | "configuration";
type ActiveOperation = { kind: OperationKind; value: ServerOperation };

const operationIsActive = (operation: ServerOperation) =>
  operation.status === "pending" || operation.status === "running";
const operationLabel = (operation: ServerOperation) =>
  operation.status === "pending"
    ? "Queued"
    : operation.status === "running"
      ? "In progress"
      : operation.status === "succeeded"
        ? "Completed"
        : operation.status === "cancelled"
          ? "Cancelled"
          : "Failed";
const formatBytes = (value: number) => {
  if (value >= 1024 ** 3) {
    const gigabytes = value / 1024 ** 3;
    return `${Number.isInteger(gigabytes) ? gigabytes : gigabytes.toFixed(1)} GB`;
  }
  return `${Math.round(value / 1024 ** 2)} MB`;
};

export function InfrastructureManager() {
  const { project, organizations } = useWorkspace();
  const organizationId = project?.organization_id ?? "";
  const organization = organizations.find((item) => item.organization_id === organizationId);
  const canManage = ["owner", "admin"].includes(organization?.role ?? "");
  const [servers, setServers] = useState<CustomerServer[]>([]);
  const [operations, setOperations] = useState<Record<string, ActiveOperation>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [terraformFocused, setTerraformFocused] = useState(false);

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      if (!organizationId) return;
      setLoading(true);
      setError("");
      try {
        const result = await listCustomerServers(organizationId, signal);
        if (!signal?.aborted) {
          setServers(result);
          const statusResults = await Promise.allSettled(
            result.map((server) =>
              server.status === "verified"
                ? getServerConfiguration(organizationId, server.server_id, signal)
                : getServerVerification(organizationId, server.server_id, signal),
            ),
          );
          if (!signal?.aborted) {
            const restored: Record<string, ActiveOperation> = {};
            statusResults.forEach((status, index) => {
              if (status.status !== "fulfilled") return;
              const server = result[index];
              if (!server) return;
              restored[server.server_id] = {
                kind: server.status === "verified" ? "configuration" : "verification",
                value: status.value,
              };
            });
            setOperations(restored);
          }
        }
      } catch (cause) {
        if (!signal?.aborted && !isStaleRequest(cause))
          setError(cause instanceof Error ? cause.message : "Could not load infrastructure");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [organizationId],
  );

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void refresh(controller.signal);
    });
    return () => {
      controller.abort();
    };
  }, [refresh]);

  const operationFollowers = useMemo<EventFollower<ServerOperation>[]>(
    () =>
      Object.entries(operations)
        .filter(([, operation]) => operationIsActive(operation.value))
        .map(([serverId, operation]) => {
          const eventsUrl =
            operation.value.events_url ??
            serverOperationEventsUrl(organizationId, serverId, operation.kind, operation.value.operation_id);
          const eventName = `server_${operation.kind}`;
          const reconcile = (signal: AbortSignal) =>
            (operation.kind === "verification"
              ? getServerVerification(organizationId, serverId, signal)
              : getServerConfiguration(organizationId, serverId, signal)
            ).then((value) => (value.operation_id === operation.value.operation_id ? value : null));
          return {
            key: `${organizationId}:${serverId}:${operation.kind}:${operation.value.operation_id}`,
            connect: (signal, onEvent, lastEventId) =>
              streamServerOperation(eventsUrl, signal, onEvent, lastEventId),
            reconcile,
            parseSnapshot: (event) => {
              if (event.type !== `${eventName}.snapshot` && event.type !== `${eventName}.terminal`)
                return null;
              try {
                const value = JSON.parse(event.data) as ServerOperation;
                return value.operation_id === operation.value.operation_id ? value : null;
              } catch {
                return null;
              }
            },
            applySnapshot: (value) => {
              setOperations((current) => ({ ...current, [serverId]: { kind: operation.kind, value } }));
              if (!operationIsActive(value)) void refresh();
            },
            isTerminal: (value) => !operationIsActive(value),
          };
        }),
    [operations, organizationId, refresh],
  );
  useEventFollowers(operationFollowers, !!organizationId);

  return (
    <div
      className={`mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10 grid content-start gap-5 ${terraformFocused ? "gap-0" : ""}`}
    >
      <header
        className={`flex min-h-[66px] items-center justify-between gap-4 max-[740px]:grid max-[740px]:gap-3 ${terraformFocused ? "hidden" : ""}`}
      >
        <div className="grid min-w-0 gap-[6px]">
          <h1 className="m-0 text-[30px] font-semibold leading-[1.35] tracking-[-.04em] max-[740px]:text-[26px] max-[740px]:leading-[44px]">
            Customer infrastructure
          </h1>
          <p className="m-0 text-sm leading-[1.35]">
            Manage verified customer-owned VPS targets and approved runtime configuration.
          </p>
        </div>
        {canManage && (
          <Link
            className={buttonClassName("primary", "min-h-11 min-w-[178px] max-[740px]:w-full")}
            href={`/dashboard/projects/${project?.project_id}/infrastructure/register`}
          >
            Register VPS
          </Link>
        )}
      </header>
      {error && (
        <p className={alertClassName("error")} role="alert">
          {error}
        </p>
      )}
      {!canManage && (
        <p className={noticeClassName()}>
          Organization administrators can register and configure customer servers.
        </p>
      )}

      <div
        className={`grid min-w-0 grid-cols-[minmax(0,720fr)_minmax(250px,352fr)] items-start gap-6 max-[900px]:grid-cols-1 ${terraformFocused ? "grid-cols-[minmax(0,1fr)]" : ""}`}
      >
        <section
          className={`grid min-w-0 content-start gap-4 rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[680px]:p-4 ${terraformFocused ? "hidden" : ""}`}
          aria-labelledby="servers-title"
        >
          <header className="flex items-center justify-between gap-3">
            <div>
              <h2 className="m-0 text-[18px] font-semibold leading-6" id="servers-title">
                Registered servers
              </h2>
            </div>
          </header>
          {loading ? (
            <p className="m-0 text-xs text-ownlayer-muted" role="status">
              Loading organization servers…
            </p>
          ) : servers.length ? (
            <div className="grid min-w-0 gap-4">
              {servers.map((server) => {
                const operation = operations[server.server_id];
                const serverStatusClass =
                  server.status === "verified"
                    ? "bg-ownlayer-success-subtle text-ownlayer-success"
                    : server.status === "pending_verification"
                      ? "bg-ownlayer-surface-hover text-ownlayer-muted"
                      : "bg-ownlayer-danger-subtle text-ownlayer-danger";
                return (
                  <article
                    className="flex min-h-[170px] w-[calc(100%+2px)] min-w-0 flex-col rounded-[12px] border border-ownlayer-border bg-ownlayer-surface-subtle px-4 pb-4 pt-[17px]"
                    key={server.server_id}
                  >
                    <header className="flex h-[54px] w-[calc(100%+2px)] items-center justify-between gap-3 max-[560px]:h-auto max-[560px]:items-start max-[560px]:flex-col">
                      <div>
                        <h3 className="m-0 text-[17px] font-semibold leading-[22px]">{server.name}</h3>
                        <p className="m-0 mt-1 text-[13px] leading-[19px] text-ownlayer-muted">
                          {server.hostname}:{server.port} · {server.username}
                        </p>
                      </div>
                      <span
                        className={`inline-flex h-8 w-[128px] flex-none items-center rounded-md px-2 text-xs font-medium ${serverStatusClass}`}
                      >
                        {server.status === "pending_verification"
                          ? "• Pending"
                          : server.status === "verified"
                            ? "✓ Verified"
                            : "Disconnected"}
                      </span>
                    </header>
                    {server.inspection && (
                      <p className="m-0 mt-[10px] w-[calc(100%+2px)] text-[13px] leading-[1.35] text-ownlayer-muted">
                        {server.inspection.distribution} · {server.inspection.cpu_count} CPU ·{" "}
                        {formatBytes(server.inspection.memory_bytes)} RAM ·{" "}
                        {server.inspection.docker_version ? "Docker detected" : "Docker not detected"}
                      </p>
                    )}
                    {operation &&
                      (operationIsActive(operation.value) ||
                        operation.value.status === "failed" ||
                        operation.value.status === "cancelled") && (
                        <p className="m-0 mt-2 text-xs text-ownlayer-muted" role="status">
                          {operation.kind === "verification" ? "Verification" : "Runtime configuration"}:{" "}
                          {operationLabel(operation.value)}
                          {operation.value.status === "failed"
                            ? ". Review the server details and retry when ready."
                            : ""}
                        </p>
                      )}
                    {server.status === "pending_verification" && !operation && (
                      <p className="m-0 mt-[10px] w-[calc(100%+2px)] text-[13px] leading-[1.35] text-ownlayer-muted">
                        Verify the host fingerprint and prerequisites before runtime configuration.
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {(server.status === "pending_verification" || server.status === "verified") && (
                        <Link
                          className={buttonClassName(
                            "secondary",
                            `rounded-lg ${server.status === "verified" ? "h-11 w-[192px]" : "h-11 w-[142px]"}`,
                          )}
                          href={`/dashboard/projects/${project?.project_id}/infrastructure/${server.server_id}`}
                        >
                          {server.status === "verified" ? "View verified server" : "Verify server"}
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="m-0 rounded-lg border border-dashed border-ownlayer-border p-4 text-xs text-ownlayer-muted">
              No customer servers are registered in this organization.
            </p>
          )}
        </section>
        <aside
          className={`grid min-w-0 content-start gap-4 ${terraformFocused ? "contents" : ""}`}
          aria-label="Infrastructure options"
        >
          <TerraformManager isFocused={terraformFocused} onFocusChange={setTerraformFocused} />
          <section
            className={`grid min-w-0 min-h-[120px] content-start gap-[10px] rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[680px]:p-4 ${terraformFocused ? "hidden" : ""}`}
            aria-labelledby="infrastructure-handover-heading"
          >
            <h2 className="m-0 text-[18px] font-semibold leading-6" id="infrastructure-handover-heading">
              Management handover
            </h2>
            <p className="m-0 text-[13px] leading-[18px] text-ownlayer-muted">
              Revoking management access does not destroy your servers, repositories or persistent data.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
