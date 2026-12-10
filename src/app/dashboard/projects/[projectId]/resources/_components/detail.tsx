"use client";
import "./resource-presentation.module.css";
import styles from "./detail.module.css";
import { ConnectionDialog } from "./connection-dialog";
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
  resourceDeletionConfirmation,
} from "./resource-lifecycle";
import { useResourceConnection } from "./use-resource-connection";
import { getResource, getResourceCatalog } from "@/lib/api/resources";
import { getOperation } from "@/lib/api/operations";

const terminal = new Set(["succeeded", "failed", "cancelled"]);
const dateTime = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
export function ResourceDetail({ id }: { id: string }) {
  const { project, principal } = useWorkspace();
  const now = useCurrentMinute();
  const projectId = project?.project_id ?? "";
  const projectRole = principal?.memberships.find((membership) => membership.project_id === projectId)?.role;
  const [data, setData] = useState<Resource | null>(null);
  const [operation, setOperation] = useState<Operation | null>(null);
  const [options, setOptions] = useState<ResourceOption[]>([]);
  const [renewing, setRenewing] = useState(false);
  const [renewSeconds, setRenewSeconds] = useState(0);
  const [error, setError] = useState("");
  const [operationError, setOperationError] = useState("");
  const [operationUrls, setOperationUrls] = useState<{ id: string; status: string; events: string } | null>(
    null,
  );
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
  const showDialog = !!connection || renewing;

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
      eventsUrl: operationUrls.events,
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
  }, [closeConnection, setRenewing]);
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
  const facts = data
    ? [
        ["Resource ID", data.id],
        ["Owner ID", data.owner_id],
        ["Project", data.project_id],
        ["Environment ID", data.environment_id ?? "Not assigned"],
        ["Template", data.template_id],
        ["Target", data.target_id],
        ["Size", data.size_id],
        ["Desired state", data.desired_state],
        ["Revision", String(data.revision)],
        ["Created", dateTime(data.created_at)],
        ["Expires", dateTime(data.expires_at)],
        ...(data.failure_code ? [["Failure code", data.failure_code]] : []),
      ]
    : [];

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
    if (!data || !canManageResource || !window.confirm(resourceDeletionConfirmation(data))) return;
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
          events: accepted.events_url ?? accepted.status_url.replace(/\/?$/, "/events"),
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
    <div className={`content-wrap detail-content resource-route ${styles.page}`}>
      <p>
        <Link href={`/dashboard/projects/${projectId}/resources`}>← Project resources</Link>
      </p>
      <header className="page-heading">
        <div>
          <div className="eyebrow">PROJECT WORKSPACE / RESOURCE</div>
          <h1>{data?.display_name ?? "Resource details"}</h1>
          <p>Lifecycle state and configuration for this project resource.</p>
        </div>
        {data && (
          <div className={`actions ${styles.lifecycleActions}`}>
            <StatusBadge variant="resource" status={data.status}>
              {data.status.replaceAll("_", " ")}
            </StatusBadge>
            {canManageResource && (
              <>
                <button
                  className="secondary-button"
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
                  onClick={() => void deleteResource()}
                >
                  {data.status === "cleanup_failed"
                    ? "Retry cleanup"
                    : data.status === "deleting"
                      ? "Deletion tracked"
                      : "Delete"}
                </button>
              </>
            )}
          </div>
        )}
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
          <div className="grid cols2 resource-detail-grid">
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <div className="eyebrow">RESOURCE CONFIGURATION</div>
                  <h2>Resource information</h2>
                </div>
              </div>
              <dl className="detail-facts">
                {facts.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <div className="eyebrow">LIFECYCLE</div>
                  <h2>Operation progress</h2>
                </div>
                <span className={`status status-${operation?.status ?? data.status}`}>
                  {operation?.status ?? data.status}
                </span>
              </div>
              {operation ? (
                <>
                  <dl className="detail-facts">
                    <div>
                      <dt>Action</dt>
                      <dd>{operation.action}</dd>
                    </div>
                    <div>
                      <dt>Latest status</dt>
                      <dd>{operation.status}</dd>
                    </div>
                    <div>
                      <dt>Attempt</dt>
                      <dd>{operation.attempts}</dd>
                    </div>
                    <div>
                      <dt>Updates</dt>
                      <dd>{`Stream ${streamState}`}</dd>
                    </div>
                    {operation.error_code && (
                      <div>
                        <dt>Error code</dt>
                        <dd>{operation.error_code}</dd>
                      </div>
                    )}
                  </dl>
                  {terminal.has(operation.status) && (
                    <button
                      className="secondary-button"
                      onClick={() => setOperationRefresh((value) => value + 1)}
                    >
                      Refresh operation status
                    </button>
                  )}
                  {streamState === "unavailable" && !terminal.has(operation.status) && (
                    <button className="secondary-button" onClick={() => setStreamRetry((value) => value + 1)}>
                      Retry operation stream
                    </button>
                  )}
                </>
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
              {data.failure_code && (
                <p className="failure-line" role="status">
                  Resource needs attention · {data.failure_code}
                </p>
              )}
            </section>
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
    </div>
  );
}
