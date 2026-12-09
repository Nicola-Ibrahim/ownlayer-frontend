"use client";
import "./resource-presentation.module.css";
import { ConnectionDialog } from "./connection-dialog";
import { LeaseDialog } from "./lease-dialog";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAccessibleDialog } from "@/components/ui/use-accessible-dialog";
import { useCurrentMinute } from "@/components/ui/use-current-minute";
import Link from "next/link";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import type { Resource, ResourceOption } from "@/lib/api/contracts";
import { useWorkspace } from "@/providers/workspace-provider";
import { useResources } from "./use-resources";
import {
  canManageResource as canManageResourceForUser,
  getLeaseExtensionChoices,
  requestResourceDeletion,
  renewResourceLease,
  resourceDeletionConfirmation,
} from "./resource-lifecycle";
import { useResourceConnection } from "./use-resource-connection";
import { Icon } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import { requestResource } from "@/lib/api/resources";
type PendingRequest = {
  body: string;
  key: string;
};

const optionKey = (option: ResourceOption) =>
  `${option.template_id}:${option.version}:${option.target_id}:${option.size.id}`;
const formatDate = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
const formatBytes = (value: number) =>
  value >= 1024 ** 3 ? `${(value / 1024 ** 3).toFixed(1)} GB` : `${Math.round(value / 1024 ** 2)} MB`;
export function ResourceDashboard() {
  const { project, principal } = useWorkspace();
  const now = useCurrentMinute();
  const projectRole = principal?.memberships.find(
    (membership) => membership.project_id === project?.project_id,
  )?.role;
  const canRequestResources =
    ["admin", "developer"].includes(projectRole ?? "") &&
    (principal?.scopes.includes("resources:write") ?? false);
  const {
    resources,
    options,
    operations,
    streamStates,
    error,
    resourceError,
    catalogError,
    after,
    loading,
    refresh,
    loadMore,
    updateResource,
    rememberOperation,
    retryStream,
  } = useResources();
  const [name, setName] = useState("");
  const [environment, setEnvironment] = useState("");
  const [optionValue, setOptionValue] = useState("");
  const [ttl, setTtl] = useState(3600);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [pendingRequest, setPendingRequest] = useState<PendingRequest | null>(null);
  const [renewing, setRenewing] = useState<Resource | null>(null);
  const [renewSeconds, setRenewSeconds] = useState(7200);
  const dialogRef = useRef<HTMLElement | null>(null);
  const mounted = useRef(false);
  const selectedOption = useMemo(
    () => options.find((option) => optionKey(option) === optionValue),
    [options, optionValue],
  );
  const {
    connection,
    loading: connectionLoading,
    error: connectionError,
    reveal: revealConnectionById,
    close: closeConnection,
  } = useResourceConnection(`${project?.project_id ?? ""}:${principal?.user_id ?? ""}`);
  const showDialog = !!connection || !!renewing;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      if (!project) {
        setEnvironment("");
        return;
      }
      setEnvironment((current) =>
        project.environments.some((item) => item.id === current)
          ? current
          : (project.environments[0]?.id ?? ""),
      );
      const available =
        options.find((item) => optionKey(item) === optionValue && item.requestable) ??
        options.find((item) => item.requestable);
      setOptionValue(available ? optionKey(available) : "");
      if (available) setTtl((current) => Math.min(current, available.max_lifetime_seconds));
    });
    return () => {
      active = false;
    };
  }, [project, options, optionValue]);
  const closeDialogs = useCallback(() => {
    closeConnection();
    setRenewing(null);
  }, [closeConnection, setRenewing]);
  useAccessibleDialog(showDialog, dialogRef, closeDialogs);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        closeConnection();
        setRenewing(null);
      }
    });
    return () => {
      active = false;
    };
  }, [project?.project_id, principal?.user_id, closeConnection]);

  async function createResource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project || !selectedOption?.requestable || !environment || !name.trim()) return;
    const body = JSON.stringify({
      environment_id: environment,
      display_name: name.trim(),
      template_id: selectedOption.template_id,
      version: selectedOption.version,
      target_id: selectedOption.target_id,
      size_id: selectedOption.size.id,
      ttl_seconds: Math.min(ttl, selectedOption.max_lifetime_seconds),
    });
    const pending = pendingRequest?.body === body ? pendingRequest : { body, key: crypto.randomUUID() };
    setPendingRequest(pending);
    setBusy(true);
    setNotice("");
    setActionError("");
    const generation = apiGeneration();
    const projectId = project.project_id;
    try {
      const accepted = await requestResource(projectId, pending.key, body);
      if (!mounted.current || !isApiGenerationCurrent(generation)) return;
      rememberOperation(accepted);
      setPendingRequest(null);
      setName("");
      setNotice(`Request accepted. Operation ${accepted.operation_id} is being processed.`);
      await refresh();
      if (projectId !== project.project_id) return;
    } catch (cause) {
      if (mounted.current && !isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setActionError(
          `${cause instanceof Error ? cause.message : "Request failed"}. Retry with the same request details to reuse its idempotency key.`,
        );
    } finally {
      if (mounted.current && isApiGenerationCurrent(generation)) setBusy(false);
    }
  }
  function revealConnection(resource: Resource) {
    const allowed = resource.status === "ready" && resource.desired_state !== "deleted";
    if (!allowed) return;
    setNotice("");
    setActionError("");
    void revealConnectionById(resource.id);
  }

  async function renewResource() {
    if (!renewing) return;
    const generation = apiGeneration();
    const resource = renewing;
    setActionError("");
    setNotice("");
    setBusy(true);
    setNotice("");
    try {
      const updated = await renewResourceLease(resource, renewSeconds);
      if (!mounted.current || !isApiGenerationCurrent(generation)) return;
      setRenewing(null);
      updateResource(updated);
      setNotice("Resource lease updated.");
    } catch (cause) {
      if (mounted.current && !isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setActionError(cause instanceof Error ? cause.message : "Lease update failed");
    } finally {
      if (mounted.current && isApiGenerationCurrent(generation)) setBusy(false);
    }
  }
  async function deleteResource(resource: Resource) {
    if (!window.confirm(resourceDeletionConfirmation(resource))) return;
    const generation = apiGeneration();
    setBusy(true);
    setNotice("");
    setActionError("");
    try {
      const accepted = await requestResourceDeletion(resource);
      rememberOperation(accepted);
      if (!mounted.current || !isApiGenerationCurrent(generation)) return;
      setNotice(`Deletion requested for ${resource.display_name}. Cleanup status remains visible here.`);
      await refresh();
    } catch (cause) {
      if (mounted.current && !isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setActionError(
          `${cause instanceof Error ? cause.message : "Deletion request failed"}. The resource remains listed so cleanup can be retried.`,
        );
    } finally {
      if (mounted.current && isApiGenerationCurrent(generation)) setBusy(false);
    }
  }
  return (
    <div className="content-wrap resource-route">
      <header className="page-heading">
        <div>
          <div className="eyebrow">DEVELOPER PLATFORM</div>
          <h1>Your resources</h1>
          <p>Approved development databases, operation status and lease expiry.</p>
        </div>
        <span className="environment-pill">
          {project?.configured ? "Project configured" : "Setup required"}
        </span>
      </header>
      {(actionError || connectionError) && (
        <p role="alert" className="alert error">
          {actionError || connectionError}
          <button onClick={() => setActionError("")} aria-label="Dismiss">
            ×
          </button>
        </p>
      )}
      {notice && (
        <p role="status" className="alert success">
          {notice}
          <button onClick={() => setNotice("")} aria-label="Dismiss">
            ×
          </button>
        </p>
      )}
      <div className="dashboard-grid">
        <section className="panel request-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">RESOURCE CATALOG</div>
              <h2>Request a database</h2>
            </div>
          </div>
          {!project?.configured && (
            <p className="notice-box">
              This project is not configured for self-service resources. Contact your platform administrator.
            </p>
          )}
          {options.length > 0 && options.every((item) => !item.requestable) && (
            <p className="notice-box muted">
              Approved options are listed, but no verified database runtime is currently available.
            </p>
          )}
          {catalogError && (
            <p role="alert" className="failure-line">
              Catalog unavailable: {catalogError}
            </p>
          )}
          {canRequestResources ? (
            <form className="request-form" onSubmit={createResource}>
              <label>
                Database option
                <select
                  required
                  value={optionValue}
                  onChange={(event) => setOptionValue(event.target.value)}
                  disabled={!options.some((item) => item.requestable)}
                >
                  <option value="">Select an approved option</option>
                  {options.map((item) => (
                    <option key={optionKey(item)} value={optionKey(item)} disabled={!item.requestable}>
                      {item.template_id} · PostgreSQL {item.version} · {item.size.id}
                      {item.requestable ? "" : ` — ${item.unavailable_reason ?? "Not available"}`}
                    </option>
                  ))}
                </select>
              </label>
              {selectedOption && (
                <div className="option-specs">
                  <span>
                    <b>{selectedOption.size.cpu_millis / 1000}</b> vCPU
                  </span>
                  <span>
                    <b>{formatBytes(selectedOption.size.memory_bytes)}</b> memory
                  </span>
                  <span>
                    <b>{formatBytes(selectedOption.size.storage_bytes)}</b> storage
                  </span>
                </div>
              )}
              <label>
                Resource name
                <input
                  required
                  maxLength={100}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. checkout-feature-test"
                />
              </label>
              <label>
                Environment
                <select
                  required
                  value={environment}
                  onChange={(event) => setEnvironment(event.target.value)}
                  disabled={!project?.environments.length}
                >
                  <option value="">Choose an environment</option>
                  {project?.environments.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Lifetime
                <select
                  value={ttl}
                  onChange={(event) => setTtl(Number(event.target.value))}
                  disabled={!selectedOption}
                >
                  <option value="">Choose a lifetime</option>
                  {selectedOption &&
                    [
                      ...new Set(
                        [3600, 14400, 28800, 86400]
                          .filter((seconds) => seconds <= selectedOption.max_lifetime_seconds)
                          .concat(selectedOption.max_lifetime_seconds),
                      ),
                    ]
                      .sort((a, b) => a - b)
                      .map((seconds) => (
                        <option key={seconds} value={seconds}>
                          {seconds < 3600
                            ? `${seconds / 60} minutes`
                            : seconds % 3600 === 0
                              ? `${seconds / 3600} hour${seconds === 3600 ? "" : "s"}`
                              : `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`}
                        </option>
                      ))}
                </select>
                <span className="field-hint">
                  Maximum:{" "}
                  {selectedOption ? `${Math.floor(selectedOption.max_lifetime_seconds / 3600)} hours` : "—"}
                </span>
              </label>
              <div className="form-footer">
                <span className="policy-note">Database and stored data are removed at expiry.</span>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={
                    busy ||
                    !project?.configured ||
                    !environment ||
                    !name.trim() ||
                    !selectedOption?.requestable
                  }
                >
                  {busy ? "Working…" : "Request database →"}
                </button>
              </div>
            </form>
          ) : (
            <p className="notice-box muted">Your project role does not include resource request access.</p>
          )}
        </section>
        <section className="panel resources-panel">
          <div className="panel-heading resources-heading">
            <div>
              <div className="eyebrow">PROJECT ENVIRONMENTS</div>
              <h2>
                Active resources <span className="count">{resources.length}</span>
              </h2>
            </div>
            <button className="refresh-button" onClick={() => void refresh()} aria-label="Refresh resources">
              <Icon name="refresh" />
            </button>
          </div>
          {resourceError && (
            <p role="alert" className="failure-line">
              Resources unavailable: {resourceError}{" "}
              <button type="button" onClick={() => void refresh()}>
                Retry
              </button>
            </p>
          )}
          {loading && resources.length === 0 && <p role="status">Loading resources…</p>}
          {!loading && !resourceError && resources.length === 0 && (
            <p className="empty-state">
              No resources yet. Requested resources will appear with their status and expiry.
            </p>
          )}
          <div className="resource-list">
            {resources.map((resource) => {
              const choices = getLeaseExtensionChoices(resource, options, now);
              const ready = resource.status === "ready" && resource.desired_state !== "deleted";
              return (
                <article className="resource-card" key={resource.id}>
                  <div className="resource-card-top">
                    <div className="db-icon">
                      <Icon name="database" size={19} />
                    </div>
                    <div className="resource-title">
                      <Link href={`/dashboard/projects/${project?.project_id}/resources/${resource.id}`}>
                        <strong>{resource.display_name}</strong>
                      </Link>
                      <span>
                        {resource.template_id.replaceAll("_", " ")} · {resource.target_id} ·{" "}
                        {resource.size_id}
                      </span>
                    </div>
                    <StatusBadge variant="resource" status={resource.status}>
                      <i />
                      {resource.status.replaceAll("_", " ")}
                    </StatusBadge>
                  </div>
                  <div className="resource-meta">
                    <span>
                      <small>ENVIRONMENT</small>
                      <b>
                        {project?.environments.find((item) => item.id === resource.environment_id)?.name ??
                          "Environment"}
                      </b>
                    </span>
                    <span>
                      <small>EXPIRES</small>
                      <b>{formatDate(resource.expires_at)}</b>
                    </span>
                    <span>
                      <small>RESOURCE ID</small>
                      <b className="mono">{resource.id.slice(0, 8)}</b>
                    </span>
                  </div>
                  {operations[resource.id] && (
                    <div className={`operation-line operation-${operations[resource.id].status}`}>
                      Operation {operations[resource.id].action} · {operations[resource.id].status}
                      {operations[resource.id].error_code ? ` · ${operations[resource.id].error_code}` : ""} ·
                      attempt {operations[resource.id].attempts} · stream{" "}
                      {streamStates[operations[resource.id].id] ?? "not connected"}
                      {["unavailable", "timed out"].includes(streamStates[operations[resource.id].id]) && (
                        <button type="button" onClick={() => retryStream(operations[resource.id].id)}>
                          Retry stream
                        </button>
                      )}
                    </div>
                  )}
                  {resource.failure_code && (
                    <div className="failure-line" role="status">
                      Provisioning or cleanup needs attention · {resource.failure_code}. The resource remains
                      tracked.
                    </div>
                  )}
                  {connection?.resourceId === resource.id && (
                    <div className="inline-connection">
                      Connection is open in the secure dialog.{" "}
                      <button onClick={() => void revealConnection(resource)}>Show again</button>
                    </div>
                  )}
                  {canManageResourceForUser(resource, principal?.user_id, projectRole) ? (
                    <div className="resource-actions">
                      <button
                        onClick={() => void revealConnection(resource)}
                        disabled={!ready || busy || connectionLoading}
                      >
                        <Icon name="connect" /> <span>Connect</span>
                      </button>
                      <button
                        onClick={() => {
                          setRenewing(resource);
                          setRenewSeconds(choices[0] ?? 0);
                        }}
                        disabled={!ready || busy || !choices.length}
                      >
                        <Icon name="clock" /> <span>Extend</span>
                      </button>
                      <button
                        className="delete-action"
                        onClick={() => void deleteResource(resource)}
                        disabled={resource.status === "deleting" || busy}
                      >
                        <Icon name="trash" />{" "}
                        <span>
                          {resource.status === "deleting"
                            ? "Deletion tracked"
                            : resource.status === "cleanup_failed"
                              ? "Retry cleanup"
                              : "Delete"}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <p className="field-hint">
                      Lifecycle actions are available to the resource owner and project administrators.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
          {after && (
            <button className="secondary-button" type="button" onClick={() => void loadMore()}>
              Load more resources
            </button>
          )}
          {error && <p role="status">{error}</p>}
        </section>
      </div>
      {connection && (
        <ConnectionDialog
          details={connection.details}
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
      {renewing && (
        <LeaseDialog
          resource={renewing}
          choices={getLeaseExtensionChoices(renewing, options, now)}
          seconds={renewSeconds}
          busy={busy}
          dialogRef={dialogRef}
          onSecondsChange={setRenewSeconds}
          onClose={() => setRenewing(null)}
          onRenew={renewResource}
        />
      )}
    </div>
  );
}
