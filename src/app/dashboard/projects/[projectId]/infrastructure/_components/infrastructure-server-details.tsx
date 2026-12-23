"use client";

import { alertClassName, noticeClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { isStaleRequest } from "@/lib/api/client";
import { followEventStream } from "@/lib/api/events";
import { isSampleWorkspaceEnabled } from "@/lib/sample/session";
import {
  getServerConfiguration,
  getServerVerification,
  listCustomerServers,
  requestServerConfiguration,
  requestServerVerification,
  serverOperationEventsUrl,
  streamServerOperation,
} from "@/lib/api/infrastructure";
import type { CustomerServer, ServerOperation } from "@/lib/api/infrastructure";
import { useWorkspace } from "@/providers/workspace-provider";
import { useConfirmationDialog } from "@/components/ui/confirmation-dialog";

type OperationKind = "verification" | "configuration";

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

export function InfrastructureServerDetails({ serverId }: { serverId: string }) {
  const { confirm, confirmationDialog } = useConfirmationDialog();
  const { project, organizations } = useWorkspace();
  const organizationId = project?.organization_id ?? "";
  const organization = organizations.find((item) => item.organization_id === organizationId);
  const canManage = ["owner", "admin"].includes(organization?.role ?? "");
  const sampleMode = isSampleWorkspaceEnabled();
  const [server, setServer] = useState<CustomerServer | null>(null);
  const [operation, setOperation] = useState<ServerOperation | null>(null);
  const [operationKind, setOperationKind] = useState<OperationKind>("verification");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      if (!organizationId) return;
      setError("");
      try {
        const servers = await listCustomerServers(organizationId, signal);
        if (signal?.aborted) return;
        const current = servers.find((item) => item.server_id === serverId) ?? null;
        setServer(current);
        if (current) {
          const kind = current.status === "verified" ? "configuration" : "verification";
          try {
            const latest =
              kind === "verification"
                ? await getServerVerification(organizationId, current.server_id, signal)
                : await getServerConfiguration(organizationId, current.server_id, signal);
            if (!signal?.aborted) {
              setOperationKind(kind);
              setOperation(latest);
            }
          } catch (cause) {
            if (!isStaleRequest(cause) && !signal?.aborted) setOperation(null);
          }
        }
      } catch (cause) {
        if (!signal?.aborted && !isStaleRequest(cause))
          setError(cause instanceof Error ? cause.message : "Could not load this customer server.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [organizationId, serverId],
  );

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void refresh(controller.signal);
    });
    return () => controller.abort();
  }, [refresh]);

  useEffect(() => {
    if (!organizationId || !server || !operation || !operationIsActive(operation)) return;
    const controller = new AbortController();
    const eventsUrl =
      operation.events_url ??
      serverOperationEventsUrl(organizationId, server.server_id, operationKind, operation.operation_id);
    const eventName = `server_${operationKind}`;
    void followEventStream<ServerOperation>({
      signal: controller.signal,
      connect: (onEvent, lastEventId) =>
        streamServerOperation(eventsUrl, controller.signal, onEvent, lastEventId),
      reconcile: async (signal) => {
        const latest =
          operationKind === "verification"
            ? await getServerVerification(organizationId, server.server_id, signal)
            : await getServerConfiguration(organizationId, server.server_id, signal);
        return latest.operation_id === operation.operation_id ? latest : null;
      },
      parseSnapshot: (event) => {
        if (event.type !== `${eventName}.snapshot` && event.type !== `${eventName}.terminal`) return null;
        try {
          const value = JSON.parse(event.data) as ServerOperation;
          return value.operation_id === operation.operation_id ? value : null;
        } catch {
          return null;
        }
      },
      applySnapshot: (latest) => {
        setOperation(latest);
        if (!operationIsActive(latest)) void refresh();
      },
      isTerminal: (latest) => !operationIsActive(latest),
    }).catch((cause) => {
      if (!controller.signal.aborted && !isStaleRequest(cause))
        setError(cause instanceof Error ? cause.message : "Operation status unavailable.");
    });
    return () => controller.abort();
  }, [organizationId, operation, operationKind, refresh, server]);

  async function beginOperation(kind: OperationKind) {
    if (!server || !canManage || sampleMode) return;
    if (
      !(await confirm({
        title: kind === "verification" ? `Verify ${server.hostname}?` : `Configure ${server.hostname}?`,
        description:
          kind === "verification"
            ? "Ownlayer will verify SSH access and inspect the server."
            : "Ownlayer will install the approved Docker Compose runtime.",
        confirmLabel: kind === "verification" ? "Verify server" : "Install runtime",
      }))
    )
      return;
    setBusy(true);
    setError("");
    try {
      const requested =
        kind === "verification"
          ? await requestServerVerification(organizationId, server.server_id)
          : await requestServerConfiguration(organizationId, server.server_id);
      setOperationKind(kind);
      setOperation(requested);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start the server operation.");
    } finally {
      setBusy(false);
    }
  }

  const backHref = `/dashboard/projects/${project?.project_id}/infrastructure`;
  const verified = server?.status === "verified";
  const operationActive = !!operation && operationIsActive(operation);
  const operationCompleted = operation?.status === "succeeded";

  return (
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10 grid content-start gap-5">
      {confirmationDialog}
      <header className="flex items-start justify-between gap-[18px] max-[740px]:flex-wrap [&>div>h1]:mb-[7px] [&>div>h1]:text-[29px] [&>div>h1]:font-semibold [&>div>h1]:leading-[35px] [&>div>p]:m-0 [&>div>p]:max-w-[660px] [&>div>p]:text-[13px] [&>div>p]:text-ownlayer-muted mb-0">
        <div>
          <h1>{verified ? "Verified customer server" : "Verify customer server"}</h1>
          <p>
            {verified
              ? "Review the inspected server and install the approved runtime when ready."
              : "Registration is complete. Confirm the host identity and prerequisites before configuration."}
          </p>
        </div>
      </header>
      {error && (
        <p className={alertClassName("error")} role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">Loading server details…</p>
      ) : !server ? (
        <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5 m-0 grid gap-2">
          <h2>Server not found</h2>
          <p>This server is unavailable to the current workspace.</p>
          <Link className={buttonClassName("secondary")} href={backHref}>
            Back to servers
          </Link>
        </section>
      ) : (
        <div className="grid min-w-0 grid-cols-[minmax(0,2fr)_minmax(250px,0.98fr)] items-start gap-6 max-[900px]:grid-cols-1">
          <section
            className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5 m-0 grid min-w-0 content-start gap-0 rounded-[12px] px-6 pb-6 pt-8 max-[600px]:p-4"
            aria-labelledby="server-details-heading"
          >
            <header className="flex items-start justify-between gap-4 border-b border-ownlayer-border pb-6 max-[500px]:flex-col">
              <div>
                <h2 className="m-0 text-[20px] font-semibold leading-[1.35]" id="server-details-heading">
                  {server.name}
                </h2>
                <p className="mb-0 mt-1 text-[13px] leading-[1.35] text-ownlayer-muted">
                  {server.hostname}:{server.port} · {server.username}
                </p>
              </div>
              <span
                className={`inline-flex h-8 w-[146px] shrink-0 items-center rounded-[6px] px-2 text-[12px] font-medium leading-[17px] ${verified ? "bg-ownlayer-success-subtle text-ownlayer-success" : "bg-ownlayer-surface-hover text-ownlayer-muted"}`}
              >
                {verified ? "✓ Verified" : "• Pending verification"}
              </span>
            </header>
            {verified ? (
              <>
                <dl className="my-4 grid min-w-0 grid-cols-2 gap-3 max-[600px]:grid-cols-1">
                  <div className="grid min-w-0 gap-[7px] rounded-[12px] border border-ownlayer-border p-4">
                    <dt className="text-[12px] font-medium text-ownlayer-muted">System</dt>
                    <dd className="m-0 break-words text-[17px] font-semibold">
                      {server.inspection
                        ? `${server.inspection.distribution} · ${server.inspection.architecture}`
                        : "Not reported by the host inspection"}
                    </dd>
                  </div>
                  <div className="grid min-w-0 gap-[7px] rounded-[12px] border border-ownlayer-border p-4">
                    <dt className="text-[12px] font-medium text-ownlayer-muted">Capacity</dt>
                    <dd className="m-0 break-words text-[17px] font-semibold">
                      {server.inspection
                        ? `${server.inspection.cpu_count} CPU · ${formatBytes(server.inspection.memory_bytes)}`
                        : "Not reported by the host inspection"}
                    </dd>
                  </div>
                  <label className="col-span-full grid min-w-0 gap-[6px] text-[13px] font-medium leading-[1.35] max-[600px]:col-span-auto">
                    Docker runtime
                    <input
                      className="h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 text-[14px] font-normal text-ownlayer-text"
                      readOnly
                      value={
                        server.inspection?.docker_version
                          ? `Detected · ${server.inspection.docker_version}`
                          : "Not detected by the host inspection"
                      }
                    />
                    <small className="text-[12px] font-normal leading-[1.35] text-ownlayer-muted">
                      Reported by verified host inspection.
                    </small>
                  </label>
                </dl>
                <div className="mb-4 rounded-[8px] bg-ownlayer-success-subtle p-[14px] text-[13px] leading-[1.35] text-ownlayer-text">
                  <strong className="mb-1.5 block text-ownlayer-success">
                    Runtime configuration is separate
                  </strong>
                  Only the approved runtime will be installed. The server remains customer-owned.
                </div>
                {operation && operationKind === "configuration" && (
                  <p className="my-3 text-xs text-ownlayer-muted" role="status">
                    Runtime configuration: {operationLabel(operation)}
                    {operation.error_code ? ` · ${operation.error_code}` : ""}
                  </p>
                )}
              </>
            ) : (
              <div className="my-4 rounded-[8px] bg-ownlayer-info-subtle p-[14px] text-[13px] leading-[1.35] text-ownlayer-text">
                <strong className="mb-1.5 block text-ownlayer-info">Verification required</strong>
                Verify the registered host identity and prerequisites. This is not application deployment.
                {operation && operationKind === "verification" && (
                  <p className="my-3 text-xs text-ownlayer-muted" role="status">
                    Verification: {operationLabel(operation)}
                    {operation.error_code ? ` · ${operation.error_code}` : ""}
                  </p>
                )}
              </div>
            )}
            {!canManage && (
              <p className={noticeClassName()}>Organization administrators can operate customer servers.</p>
            )}
            <div className="flex flex-wrap gap-3">
              {!verified && canManage && (
                <button
                  className={buttonClassName("primary", "h-11 w-[176px]")}
                  disabled={sampleMode || busy || operationActive}
                  onClick={() => void beginOperation("verification")}
                >
                  {busy ? "Requesting…" : operationActive ? operationLabel(operation!) : "Verify server"}
                </button>
              )}
              {verified && canManage && (
                <button
                  className={buttonClassName("primary", "h-11 w-[240px]")}
                  disabled={sampleMode || busy || operationActive || operationCompleted}
                  onClick={() => void beginOperation("configuration")}
                >
                  {busy
                    ? "Requesting…"
                    : operationActive
                      ? operationLabel(operation!)
                      : operationCompleted
                        ? "Runtime configured"
                        : "Install approved runtime"}
                </button>
              )}
              <Link
                className={buttonClassName("secondary", `h-11 ${verified ? "w-[158px]" : "w-[150px]"}`)}
                href={backHref}
              >
                Back to servers
              </Link>
            </div>
          </section>
          <aside
            className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5 m-0 min-w-0 rounded-[12px] px-6 pb-6 pt-6 max-[600px]:p-4 [&>h2]:m-0 [&>h2]:text-[18px] [&>h2]:font-semibold [&>h2]:leading-[1.35] [&>p]:m-0 [&>p]:text-[13px] [&>p]:leading-[1.35] [&>p]:text-ownlayer-muted"
            aria-labelledby="verification-details-heading"
          >
            <h2 id="verification-details-heading">Server verification</h2>
            <p>Review the host fingerprint independently before granting access.</p>
            <dl className="m-0 grid min-w-0 gap-3 [&>div]:grid [&>div]:gap-1 [&>div]:border-b [&>div]:border-ownlayer-border [&>div]:pb-3 [&_dt]:text-[12px] [&_dt]:leading-[1.35] [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:break-words [&_dd]:text-[14px] [&_dd]:font-medium [&_dd]:leading-[1.35]">
              <div>
                <dt>Server</dt>
                <dd>{server.name}</dd>
              </div>
              <div>
                <dt>SSH user</dt>
                <dd>{server.username}</dd>
              </div>
              <div>
                <dt>Fingerprint</dt>
                <dd
                  className="overflow-hidden text-ellipsis whitespace-nowrap font-mono"
                  title={server.host_key_fingerprint}
                >
                  {server.host_key_fingerprint}
                </dd>
              </div>
              <div>
                <dt>Ownership</dt>
                <dd>Customer-owned</dd>
              </div>
            </dl>
          </aside>
        </div>
      )}
    </div>
  );
}
