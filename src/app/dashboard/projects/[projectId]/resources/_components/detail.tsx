"use client";
import "./resource-presentation.module.css";
import { ConnectionDialog } from "./connection-dialog";
import { DeleteResourceDialog } from "./delete-resource-dialog";
import { LeaseDialog } from "./lease-dialog";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAccessibleDialog } from "@/components/ui/use-accessible-dialog";
import { useCurrentMinute } from "@/components/ui/use-current-minute";
import { StatusBadge } from "@/components/ui/status-badge";
import Link from "next/link";
import { apiGeneration, ApiError, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import { followOperation } from "./operation-progress/follow-operation";
import type { Operation, Resource, ResourceOption } from "@/lib/api/contracts";
import { useWorkspace } from "@/providers/workspace-provider";
import {
  canManageResource as canManageResourceForUser,
  getLeaseExtensionChoices,
  requestResourceDeletion,
  renewResourceLease,
} from "./resource-lifecycle";
import { useResourceConnection } from "./use-resource-connection";
import { getResource, getResourceCatalog } from "@/lib/api/resources";
import { getOperation } from "@/lib/api/operations";
import { isSampleWorkspaceEnabled } from "@/lib/api/sample-workspace";

const terminal = new Set(["succeeded", "failed", "cancelled"]);
const dateTime = (value?: string) => {
  if (!value || Number.isNaN(Date.parse(value))) return "Not available";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
};
const lifetimeLabel = (createdAt: string, expiresAt: string) => {
  const duration = Date.parse(expiresAt) - Date.parse(createdAt);
  if (!Number.isFinite(duration) || duration <= 0) return "Not available";
  const hours = Math.floor(duration / 3_600_000);
  const minutes = Math.floor((duration % 3_600_000) / 60_000);
  if (hours === 0) return `${minutes} minute${minutes === 1 ? "" : "s"}`;
  if (minutes === 0) return `${hours} hour${hours === 1 ? "" : "s"}`;
  return `${hours}h ${minutes}m`;
};
const formatBytes = (value: number) =>
  value >= 1024 ** 3 ? `${Number((value / 1024 ** 3).toFixed(1))} GB` : `${Math.round(value / 1024 ** 2)} MB`;
export function ResourceDetail({ id }: { id: string }) {
  const { project, principal } = useWorkspace();
  const now = useCurrentMinute();
  const projectId = project?.project_id ?? "";
  const projectRole = principal?.memberships.find((membership) => membership.project_id === projectId)?.role;
  const [data, setData] = useState<Resource | null>(null);
  const [operation, setOperation] = useState<Operation | null>(null);
  const [options, setOptions] = useState<ResourceOption[]>([]);
  const [renewing, setRenewing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [renewSeconds, setRenewSeconds] = useState(0);
  const [error, setError] = useState("");
  const [operationError, setOperationError] = useState("");
  const [operationUrls, setOperationUrls] = useState<{
    id: string;
    status: string;
    events: string | null;
  } | null>(null);
  const [streamState, setStreamState] = useState("not connected");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [operationLoading, setOperationLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [operationRefresh, setOperationRefresh] = useState(0);
  const [streamRetry, setStreamRetry] = useState(0);
  const requestSequence = useRef(0);
  const dialogRef = useRef<HTMLElement | null>(null);
  const canManageResource = !!data && canManageResourceForUser(data, principal?.user_id, projectRole);
  const {
    connection: connectionEntry,
    loading: connectionLoading,
    error: connectionError,
    reveal: revealConnectionById,
    close: closeConnection,
  } = useResourceConnection(`${projectId}:${id}:${principal?.user_id ?? ""}`);
  const connection = connectionEntry?.details ?? null;
  const showDialog = !!connection || renewing || confirmingDelete;

  const load = useCallback(
    async (signal: AbortSignal) => {
      const requestId = ++requestSequence.current;
      const generation = apiGeneration();
      const current = () =>
        !signal.aborted && requestSequence.current === requestId && isApiGenerationCurrent(generation);
      setData(null);
      setLoading(true);
      setError("");
      try {
        const result = await getResource(id, signal);
        if (current()) setData(result);
      } catch (cause) {
        if (current() && !isStaleRequest(cause))
          setError(
            cause instanceof ApiError && cause.status === 403
              ? "Your account cannot access this resource in the current project."
              : cause instanceof ApiError && cause.status === 404
                ? "This resource was not found in the current project."
                : cause instanceof Error
                  ? cause.message
                  : "Resource unavailable",
          );
      } finally {
        if (current()) setLoading(false);
      }
    },
    [id, setData, setLoading, setError],
  );

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => {
      controller.abort();
      requestSequence.current += 1;
    };
  }, [load, attempt, projectId]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setOperation(null);
      setOperationUrls(null);
      setOperationError("");
      setStreamState("not connected");
      setNotice("");
      setRenewing(false);
      setBusy(false);
    });
    return () => {
      active = false;
    };
  }, [projectId, id]);

  useEffect(() => {
    if (!operationUrls) {
      queueMicrotask(() => setOperationLoading(false));
      return;
    }
    const controller = new AbortController();
    const generation = apiGeneration();
    void getOperation(operationUrls.id, controller.signal)
      .then((snapshot) => {
        if (!controller.signal.aborted && isApiGenerationCurrent(generation)) {
          setOperation(snapshot);
          setOperationError("");
          setOperationLoading(false);
          if (terminal.has(snapshot.status)) {
            void getResource(id, controller.signal)
              .then((resource) => {
                if (!controller.signal.aborted && isApiGenerationCurrent(generation)) setData(resource);
              })
              .catch(() => undefined);
          }
        }
      })
      .catch((cause) => {
        if (!controller.signal.aborted && !isStaleRequest(cause) && isApiGenerationCurrent(generation)) {
          setOperationError(cause instanceof Error ? cause.message : "Operation status unavailable");
          setOperationLoading(false);
        }
      });
    return () => controller.abort();
  }, [operationUrls, operationRefresh, id]);

  useEffect(() => {
    const operationId = operation?.id;
    const operationStatus = operation?.status;
    if (!operationId || !operationUrls || terminal.has(operationStatus ?? "")) return;
    const controller = new AbortController();
    void followOperation({
      operationId,
      statusUrl: operationUrls.status,
      eventsUrl: operationUrls.events ?? undefined,
      signal: controller.signal,
      onOperation: (snapshot) => {
        setOperation(snapshot);
        setOperationError("");
      },
      onState: (state) => setStreamState(state),
      onTerminal: async () => {
        const generation = apiGeneration();
        try {
          const resource = await getResource(id, controller.signal);
          if (!controller.signal.aborted && isApiGenerationCurrent(generation)) setData(resource);
        } catch {
          /* A completed deletion may make the resource route return 404. */
        }
      },
    }).catch((cause) => {
      if (!controller.signal.aborted && !isStaleRequest(cause))
        setOperationError(cause instanceof Error ? cause.message : "Operation stream unavailable");
    });
    return () => controller.abort();
  }, [operation?.id, operation?.status, operationUrls, id, streamRetry]);

  const closeDialogs = useCallback(() => {
    closeConnection();
    setRenewing(false);
    setConfirmingDelete(false);
  }, [closeConnection, setConfirmingDelete, setRenewing]);
  useAccessibleDialog(showDialog, dialogRef, closeDialogs);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        closeConnection();
        setRenewing(false);
      }
    });
    return () => {
      active = false;
    };
  }, [id, projectId, principal?.user_id, closeConnection]);

  const choices = useMemo(
    () => (data ? getLeaseExtensionChoices(data, options, now) : []),
    [data, options, now],
  );
  const resourceOption = data
    ? options.find(
        (option) =>
          option.template_id === data.template_id &&
          option.target_id === data.target_id &&
          option.size.id === data.size_id,
      )
    : undefined;
  const currentResourceId = data?.id ?? "";
  const resourceStatus = String(data?.status ?? "unknown");
  const templateLabel = String(data?.template_id ?? "database").replaceAll("_", " ");

  useEffect(() => {
    const controller = new AbortController();
    void getResourceCatalog(projectId, controller.signal)
      .then((catalog) => {
        if (!controller.signal.aborted) setOptions(catalog.templates ?? []);
      })
      .catch(() => {
        /* Resource details remain available if catalog metrics cannot be loaded. */
      });
    return () => controller.abort();
  }, [projectId]);

  useEffect(() => {
    if (!currentResourceId || !isSampleWorkspaceEnabled()) return;
    let active = true;
    const operationId =
      id === "728f12ca-0000-4000-8000-000000000002"
        ? "OP-SAMPLE-PROVISIONING"
        : id === "728f12ca-0000-4000-8000-000000000003"
          ? "OP-SAMPLE-CLEANUP-FAILED"
          : id === "728f12ca-0000-4000-8000-000000000004"
            ? "OP-SAMPLE-DELETING"
            : "OP-1042";
    queueMicrotask(() => {
      if (active)
        setOperationUrls({
          id: operationId,
          status: `/api/v1/operations/${operationId}`,
          events: null,
        });
    });
    return () => {
      active = false;
    };
  }, [currentResourceId, id]);

  function revealConnection() {
    if (!data || !canManageResource || data.status !== "ready" || data.desired_state === "deleted") return;
    setError("");
    setNotice("");
    void revealConnectionById(data.id);
  }

  async function openRenew() {
    if (!data || !canManageResource) return;
    setBusy(true);
    setError("");
    try {
      const catalog = await getResourceCatalog(projectId);
      setOptions(catalog.templates ?? []);
      const firstChoice = getLeaseExtensionChoices(data, catalog.templates ?? [], now)[0];
      if (!firstChoice) {
        setError("This resource has reached its maximum permitted lifetime.");
        return;
      }
      setRenewSeconds(firstChoice);
      setRenewing(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load resource lease limits");
    } finally {
      setBusy(false);
    }
  }

  async function renew() {
    if (!data || !choices.includes(renewSeconds)) return;
    setBusy(true);
    setError("");
    setNotice("");
    const generation = apiGeneration();
    try {
      const updated = await renewResourceLease(data, renewSeconds);
      if (!isApiGenerationCurrent(generation)) return;
      setData(updated);
      setRenewing(false);
      setNotice("Resource lease updated.");
    } catch (cause) {
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setError(cause instanceof Error ? cause.message : "Lease update failed");
    } finally {
      if (isApiGenerationCurrent(generation)) setBusy(false);
    }
  }

  async function deleteResource() {
    if (!data || !canManageResource) return;
    setConfirmingDelete(false);
    setBusy(true);
    setError("");
    setNotice("");
    const generation = apiGeneration();
    try {
      const accepted = await requestResourceDeletion(data);
      if (!isApiGenerationCurrent(generation)) return;
      if (accepted.operation_id) {
        setOperation(null);
        setOperationLoading(true);
        setOperationUrls({
          id: accepted.operation_id,
          status: accepted.status_url,
          events: accepted.events_url,
        });
      }
      setNotice("Deletion accepted. Cleanup status will remain visible here.");
      setAttempt((value) => value + 1);
    } catch (cause) {
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setError(
          `${cause instanceof Error ? cause.message : "Deletion request failed"}. The resource remains available so cleanup can be retried.`,
        );
    } finally {
      if (isApiGenerationCurrent(generation)) setBusy(false);
    }
  }

  return (
    <div className="content-wrap resource-route grid max-w-[1050px] gap-4 [container-type:inline-size]">
      <header className="page-heading mb-0 [&>div>h1]:mb-[7px] [&>div>h1]:[overflow-wrap:anywhere] [&>div>p]:text-[13px] [&>div>p]:leading-[19px] [&>div>p_a]:text-ownlayer-muted [&>div>p_a]:no-underline">
        <div>
          <h1>{data?.display_name ?? "Resource details"}</h1>
          <p>
            <Link href={`/dashboard/projects/${projectId}/resources`}>Temporary resources</Link>
            {data ? ` / ${data.display_name}` : ""}
          </p>
        </div>
        <Link className="secondary-button" href={`/dashboard/projects/${projectId}/resources`}>
          Back to resources
        </Link>
      </header>
      {(error || connectionError) && (
        <p className="alert error" role="alert">
          {error || connectionError}
          <button className="secondary-button" onClick={() => setAttempt((value) => value + 1)}>
            Retry
          </button>
        </p>
      )}
      {notice && (
        <p className="alert success" role="status">
          {notice}
        </p>
      )}
      {loading ? (
        <p role="status">Loading resource…</p>
      ) : error && !data ? (
        <section className="panel">
          <p role="alert">{error}</p>
          <button className="secondary-button" onClick={() => setAttempt((value) => value + 1)}>
            Retry
          </button>
        </section>
      ) : (
        data && (
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(250px,0.98fr)] items-start gap-6 max-[1100px]:grid-cols-1">
            <section className="panel m-0 grid min-w-0 gap-4 p-6 max-[680px]:p-4">
              <div className="flex items-center justify-between gap-4 border-b border-ownlayer-border pb-4 max-[500px]:items-start max-[500px]:flex-col">
                <div>
                  <h2 className="m-0 break-words text-[17px] leading-[22px]">{data.display_name}</h2>
                  <p className="mb-0 mt-1 text-xs leading-[17px] text-ownlayer-muted">
                    {templateLabel} {resourceOption?.version ?? ""} · {data.size_id} ·{" "}
                    {project?.environments.find((item) => item.id === data.environment_id)?.name ??
                      "unassigned"}
                  </p>
                </div>
                <StatusBadge variant="resource" status={resourceStatus}>
                  {resourceStatus === "ready" ? "✓ Ready" : resourceStatus.replaceAll("_", " ")}
                </StatusBadge>
              </div>
              {resourceOption && (
                <div
                  className="grid grid-cols-3 gap-2 border-b border-ownlayer-border py-4 max-[420px]:grid-cols-1"
                  aria-label="Resource capacity"
                >
                  <div className="grid min-h-14 min-w-0 content-center gap-[5px] rounded-lg border border-ownlayer-border bg-ownlayer-subtle p-[10px]">
                    <span className="text-[10px] text-ownlayer-muted">CPU</span>
                    <strong className="text-[15px] font-semibold">
                      {resourceOption.size.cpu_millis / 1000} vCPU
                    </strong>
                  </div>
                  <div className="grid min-h-14 min-w-0 content-center gap-[5px] rounded-lg border border-ownlayer-border bg-ownlayer-subtle p-[10px]">
                    <span className="text-[10px] text-ownlayer-muted">Memory</span>
                    <strong className="text-[15px] font-semibold">
                      {formatBytes(resourceOption.size.memory_bytes)}
                    </strong>
                  </div>
                  <div className="grid min-h-14 min-w-0 content-center gap-[5px] rounded-lg border border-ownlayer-border bg-ownlayer-subtle p-[10px]">
                    <span className="text-[10px] text-ownlayer-muted">Storage</span>
                    <strong className="text-[15px] font-semibold">
                      {formatBytes(resourceOption.size.storage_bytes)}
                    </strong>
                  </div>
                </div>
              )}
              {data.status === "ready" ? (
                <section className="grid gap-3" aria-labelledby="resource-information-title">
                  <h2 className="m-0 text-[15px] leading-[22px]" id="resource-information-title">
                    Resource information
                  </h2>
                  <dl className="m-0 grid grid-cols-1 gap-0 border-b border-ownlayer-border pb-4 text-xs [&>div]:grid [&>div]:grid-cols-[minmax(0,110px)_minmax(0,1fr)] [&>div]:gap-3 [&>div]:py-[7px] [&_dt]:text-[11px] [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:break-words">
                    <div>
                      <dt>Environment</dt>
                      <dd>
                        {project?.environments.find((item) => item.id === data.environment_id)?.name ??
                          "unassigned"}
                      </dd>
                    </div>
                    <div>
                      <dt>Database option</dt>
                      <dd>
                        {templateLabel} {resourceOption?.version ?? ""} · {data.size_id}
                      </dd>
                    </div>
                    <div>
                      <dt>Resource ID</dt>
                      <dd className="font-mono">{data.id.slice(0, 8)}</dd>
                    </div>
                    <div>
                      <dt>Expires</dt>
                      <dd>{dateTime(data.expires_at)}</dd>
                    </div>
                  </dl>
                </section>
              ) : (
                <section className="grid gap-3 pt-4" aria-labelledby="resource-progress-title">
                  <header className="flex items-center justify-between gap-3 max-[500px]:items-start max-[500px]:flex-col">
                    <div>
                      <h2 className="m-0 text-[17px] leading-[22px]" id="resource-progress-title">
                        Operation progress
                      </h2>
                      <p className="mb-0 mt-1.5 text-xs leading-[18px] text-ownlayer-muted">
                        Track the latest operation snapshot and live updates.
                      </p>
                    </div>
                    <StatusBadge variant="resource" status={operation?.status ?? resourceStatus}>
                      {String(operation?.status ?? resourceStatus).replaceAll("_", " ")}
                    </StatusBadge>
                  </header>
                  {operation ? (
                    <div className="grid gap-3 rounded-lg border border-ownlayer-border bg-ownlayer-subtle p-[14px]">
                      <div className="flex items-center justify-between gap-2.5 text-[13px]">
                        <strong>
                          {operation.action === "provision" ? "Provision resource" : operation.action}
                        </strong>
                        <StatusBadge variant="resource" status={String(operation.status ?? resourceStatus)}>
                          {String(operation.status ?? resourceStatus)}
                        </StatusBadge>
                      </div>
                      <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs [&_dt]:mb-1 [&_dt]:text-[10px] [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:break-words">
                        <div>
                          <dt>Operation ID</dt>
                          <dd className="mono">{operation.id.slice(0, 8)}</dd>
                        </div>
                        <div>
                          <dt>Attempt</dt>
                          <dd>{operation.attempts}</dd>
                        </div>
                        <div>
                          <dt>Updates</dt>
                          <dd>{streamState}</dd>
                        </div>
                        <div>
                          <dt>Latest status</dt>
                          <dd>{operation.status}</dd>
                        </div>
                        {operation.error_code && (
                          <div>
                            <dt>Error code</dt>
                            <dd>{operation.error_code}</dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  ) : operationLoading ? (
                    <p role="status">Checking for an operation snapshot…</p>
                  ) : operationError ? (
                    <p className="failure-line" role="alert">
                      {operationError}
                    </p>
                  ) : (
                    <p className="identity-muted">
                      No operation snapshot is currently available for this resource.
                    </p>
                  )}
                </section>
              )}
              {operation && data.status !== "ready" && (
                <p
                  className="m-0 grid gap-1 rounded-lg bg-ownlayer-info-subtle p-3 text-xs font-medium text-ownlayer-info"
                  role="status"
                >
                  {terminal.has(operation.status) ? "Operation complete" : "Operation accepted"}
                  <span className="text-[11px] font-normal leading-4 text-ownlayer-text">
                    {data.status === "ready"
                      ? "The resource is ready. Connection details are available through Connect."
                      : "Connection details are not available until the backend reports the resource as ready."}
                  </span>
                </p>
              )}
              {data.failure_code && (
                <p className="failure-line" role="status">
                  Resource needs attention · {data.failure_code}
                </p>
              )}
              {canManageResource && (
                <section
                  className="mt-0 border-t border-ownlayer-border pt-4"
                  aria-labelledby="resource-management-title"
                >
                  <h2 className="m-0 text-[17px] leading-[22px]" id="resource-management-title">
                    Management
                  </h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      className="primary-button"
                      disabled={busy || connectionLoading || data.status !== "ready"}
                      onClick={() => void revealConnection()}
                    >
                      Connect
                    </button>
                    <button
                      className="secondary-button"
                      disabled={busy || connectionLoading || data.status !== "ready"}
                      onClick={() => void openRenew()}
                    >
                      Extend lease
                    </button>
                    <button
                      className="secondary-button delete-action"
                      disabled={busy || data.status === "deleting"}
                      onClick={() => setConfirmingDelete(true)}
                    >
                      {data.status === "cleanup_failed"
                        ? "Retry cleanup"
                        : data.status === "deleting"
                          ? "Deletion tracked"
                          : "Delete"}
                    </button>
                  </div>
                </section>
              )}
              {operation && !terminal.has(operation.status) && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    className="secondary-button"
                    onClick={() => setOperationRefresh((value) => value + 1)}
                  >
                    Refresh status
                  </button>
                  <Link className="secondary-button" href={`/dashboard/projects/${projectId}/resources`}>
                    Back to resources
                  </Link>
                </div>
              )}
              {streamState === "unavailable" && operation && !terminal.has(operation.status) && (
                <button className="secondary-button" onClick={() => setStreamRetry((value) => value + 1)}>
                  Retry operation updates
                </button>
              )}
            </section>
            <aside className="grid min-w-0 content-start gap-4">
              <section className="panel m-0 min-w-0 p-6 max-[680px]:p-4">
                <h2 className="m-0 text-[17px] leading-[22px]">Lease and lifecycle</h2>
                <p className="my-2 mb-[14px] text-[11px] leading-4 text-ownlayer-muted">
                  Credentials are requested only when you open the connection dialog.
                </p>
                <dl className="m-0 grid grid-cols-1 gap-0 [&>div+div]:border-t [&>div+div]:border-ownlayer-border [&>div+div]:pt-[10px] [&>div+div]:mt-[10px]">
                  <div>
                    <dt className="mb-1 text-[10px] text-ownlayer-muted">Status</dt>
                    <dd className="m-0 text-xs">{resourceStatus.replaceAll("_", " ")}</dd>
                  </div>
                  <div>
                    <dt className="mb-1 text-[10px] text-ownlayer-muted">Lifetime</dt>
                    <dd className="m-0 text-xs">{lifetimeLabel(data.created_at, data.expires_at)}</dd>
                  </div>
                  <div>
                    <dt className="mb-1 text-[10px] text-ownlayer-muted">Expires</dt>
                    <dd className="m-0 text-xs">{dateTime(data.expires_at)}</dd>
                  </div>
                  <div>
                    <dt className="mb-1 text-[10px] text-ownlayer-muted">Desired state</dt>
                    <dd className="m-0 text-xs">{data.desired_state}</dd>
                  </div>
                </dl>
              </section>
              <section className="panel m-0 grid content-start justify-items-start gap-3 p-6 max-[680px]:p-4">
                <h2 className="m-0 text-[17px] leading-[22px]">Provisioning operation</h2>
                {operation ? (
                  <>
                    <StatusBadge variant="resource" status={String(operation.status ?? resourceStatus)}>
                      {operation.status === "succeeded"
                        ? "✓ Succeeded"
                        : String(operation.status ?? resourceStatus)}
                    </StatusBadge>
                    <p className="m-0 text-xs leading-[18px] text-ownlayer-muted">
                      Attempt {operation.attempts} · {streamState} operation snapshot
                    </p>
                  </>
                ) : operationLoading ? (
                  <p role="status">Loading operation status…</p>
                ) : (
                  <p className="m-0 text-xs leading-[18px] text-ownlayer-muted">
                    {operationError || "No operation snapshot is available."}
                  </p>
                )}
              </section>
            </aside>
          </div>
        )
      )}
      {connection && (
        <ConnectionDialog
          details={connection}
          dialogRef={dialogRef}
          onClose={closeConnection}
          onCopyResult={(copied) =>
            setNotice(
              copied
                ? "Connection string copied. Handle it like a password."
                : "Clipboard access was blocked. Select and copy manually.",
            )
          }
        />
      )}
      {renewing && data && (
        <LeaseDialog
          resource={data}
          choices={choices}
          seconds={renewSeconds}
          busy={busy}
          dialogRef={dialogRef}
          onSecondsChange={setRenewSeconds}
          onClose={() => setRenewing(false)}
          onRenew={renew}
        />
      )}
      {confirmingDelete && data && (
        <DeleteResourceDialog
          resource={data}
          busy={busy}
          dialogRef={dialogRef}
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={() => void deleteResource()}
        />
      )}
    </div>
  );
}
