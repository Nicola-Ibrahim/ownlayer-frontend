"use client";

import styles from "./detail.module.css";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { api, apiGeneration, ApiError, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import { listProjectActivity } from "@/lib/api/activity";
import type { AcceptedWork, ConnectionDetails, Operation, Resource, ResourceOption } from "@/lib/api/contracts";
import { useWorkspace } from "@/features/workspace/session";
import { deleteResource as deleteResourceById, getResource, getResourceCatalog, getResourceConnection, getResourceOperation, renewResource as submitRenewal } from "@/lib/api/resources";

const terminal = new Set(["succeeded", "failed", "cancelled"]);
const dateTime = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
function leaseOptions(resource: Resource, options: ResourceOption[]) {
  const maximum = options.filter((option) => option.template_id === resource.template_id && option.target_id === resource.target_id && option.size.id === resource.size_id).reduce((max, option) => Math.max(max, option.max_lifetime_seconds), 0);
  const created = Date.parse(resource.created_at);
  const expiry = Date.parse(resource.expires_at);
  if (!maximum || Number.isNaN(created) || Number.isNaN(expiry)) return [];
  return [7200, 14400, 28800, 43200, 86400].filter((seconds) => seconds <= maximum && created + seconds * 1000 > expiry && created + seconds * 1000 > Date.now());
}

export function ResourceDetail({ id }: { id: string }) {
  const { project, principal } = useWorkspace();
  const projectId = project?.project_id ?? "";
  const canManage = principal?.memberships.some((membership) => membership.project_id === projectId && membership.role === "admin") ?? false;
  const [data, setData] = useState<Resource | null>(null);
  const [operation, setOperation] = useState<Operation | null>(null);
  const [options, setOptions] = useState<ResourceOption[]>([]);
  const [connection, setConnection] = useState<ConnectionDetails | null>(null);
  const [renewing, setRenewing] = useState(false);
  const [renewSeconds, setRenewSeconds] = useState(0);
  const [error, setError] = useState("");
  const [operationError, setOperationError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [operationLoading, setOperationLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [operationRefresh, setOperationRefresh] = useState(0);
  const pollCount = useRef(0);
  const requestSequence = useRef(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const canManageResource = !!data && (canManage || data.owner_id === principal?.user_id);
  const showDialog = !!connection || renewing;

  const load = useCallback(async (signal: AbortSignal) => {
    const requestId = ++requestSequence.current;
    const generation = apiGeneration();
    const current = () => !signal.aborted && requestSequence.current === requestId && isApiGenerationCurrent(generation);
    setData(null); setLoading(true); setError("");
    try {
      const result = await getResource(id, signal);
      if (current()) setData(result);
    } catch (cause) {
      if (current() && !isStaleRequest(cause)) setError(cause instanceof ApiError && cause.status === 403 ? "Your account cannot access this resource in the current project." : cause instanceof ApiError && cause.status === 404 ? "This resource was not found in the current project." : cause instanceof Error ? cause.message : "Resource unavailable");
    } finally { if (current()) setLoading(false); }
  }, [id]);

  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => { controller.abort(); requestSequence.current += 1; }; }, [load, attempt]);

  useEffect(() => {
    if (!projectId) { setOperation(null); setOperationLoading(false); return; }
    const controller = new AbortController();
    const generation = apiGeneration();
    let active = true;
    setOperationLoading(true); setOperationError("");
    async function reconcile() {
      try {
        const activity = await listProjectActivity(projectId, null, controller.signal);
        const latest = activity.items.find((item) => item.resource_id === id && item.operation_id);
        if (!latest) { if (active && isApiGenerationCurrent(generation)) { setOperation(null); setOperationLoading(false); } return; }
        const snapshot = await getResourceOperation(latest.operation_id, controller.signal);
        if (active && isApiGenerationCurrent(generation)) { setOperation(snapshot); setOperationError(""); setOperationLoading(false); }
      } catch (cause) {
        if (active && isApiGenerationCurrent(generation) && !isStaleRequest(cause)) { setOperationError(cause instanceof Error ? cause.message : "Operation status unavailable"); setOperationLoading(false); }
      }
    }
    void reconcile();
    return () => { active = false; controller.abort(); };
  }, [projectId, id, operationRefresh]);

  useEffect(() => {
    if (!operation || terminal.has(operation.status) || pollCount.current >= 12) return;
    const timer = window.setTimeout(() => { pollCount.current += 1; setOperationRefresh((value) => value + 1); }, 10_000);
    return () => window.clearTimeout(timer);
  }, [operation, operationRefresh]);

  useEffect(() => {
    if (!showDialog) return;
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const focusable = () => [...(dialog?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])') ?? [])];
    focusable()[0]?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); setConnection(null); setRenewing(false); return; }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) { event.preventDefault(); return; }
      if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items.at(-1)?.focus(); }
      else if (!event.shiftKey && document.activeElement === items.at(-1)) { event.preventDefault(); items[0].focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("keydown", onKeyDown); returnFocus.current?.focus(); returnFocus.current = null; };
  }, [showDialog]);

  const choices = useMemo(() => data ? leaseOptions(data, options) : [], [data, options]);
  const facts = data ? [
    ["Resource ID", data.id], ["Owner ID", data.owner_id], ["Project", data.project_id], ["Environment ID", data.environment_id ?? "Not assigned"],
    ["Template", data.template_id], ["Target", data.target_id], ["Size", data.size_id], ["Desired state", data.desired_state],
    ["Revision", String(data.revision)], ["Created", dateTime(data.created_at)], ["Expires", dateTime(data.expires_at)],
    ...(data.failure_code ? [["Failure code", data.failure_code]] : []),
  ] : [];

  async function revealConnection() {
    if (!data || !canManageResource || data.status !== "ready" || data.desired_state === "deleted") return;
    setBusy(true); setError(""); setNotice(""); setConnection(null);
    const generation = apiGeneration();
    try {
      const details = await getResourceConnection(data.id);
      if (isApiGenerationCurrent(generation)) setConnection(details);
    } catch (cause) { if (!isStaleRequest(cause) && isApiGenerationCurrent(generation)) setError(cause instanceof Error ? cause.message : "Connection details could not be retrieved"); }
    finally { if (isApiGenerationCurrent(generation)) setBusy(false); }
  }

  async function openRenew() {
    if (!data || !canManageResource) return;
    setBusy(true); setError("");
    try {
      const catalog = await getResourceCatalog(projectId);
      setOptions(catalog.templates ?? []);
      const firstChoice = leaseOptions(data, catalog.templates ?? [])[0];
      if (!firstChoice) { setError("This resource has reached its maximum permitted lifetime."); return; }
      setRenewSeconds(firstChoice); setRenewing(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load resource lease limits"); }
    finally { setBusy(false); }
  }

  async function renew() {
    if (!data || !choices.includes(renewSeconds)) return;
    setBusy(true); setError(""); setNotice("");
    const generation = apiGeneration();
    try {
      const accepted = await submitRenewal(data.id, data.revision, new Date(Date.parse(data.created_at) + renewSeconds * 1000).toISOString());
      if (!isApiGenerationCurrent(generation)) return;
      if (accepted.operation_id) setOperation({ id: accepted.operation_id, resource_id: data.id, action: "renew", status: accepted.status, attempts: 0 });
      setRenewing(false); setNotice("Resource lease update accepted."); setAttempt((value) => value + 1); setOperationRefresh((value) => value + 1); pollCount.current = 0;
    } catch (cause) { if (!isStaleRequest(cause) && isApiGenerationCurrent(generation)) setError(cause instanceof Error ? cause.message : "Lease update failed"); }
    finally { if (isApiGenerationCurrent(generation)) setBusy(false); }
  }

  async function deleteResource() {
    if (!data || !canManageResource || !window.confirm(`Delete ${data.display_name}? This permanently removes its database container, volume, and data.`)) return;
    setBusy(true); setError(""); setNotice("");
    const generation = apiGeneration();
    try {
      const accepted = await deleteResourceById(data.id);
      if (!isApiGenerationCurrent(generation)) return;
      if (accepted.operation_id) setOperation({ id: accepted.operation_id, resource_id: data.id, action: "delete", status: accepted.status, attempts: 0 });
      setNotice("Deletion accepted. Cleanup status will remain visible here."); setAttempt((value) => value + 1); setOperationRefresh((value) => value + 1); pollCount.current = 0;
    } catch (cause) { if (!isStaleRequest(cause) && isApiGenerationCurrent(generation)) setError(`${cause instanceof Error ? cause.message : "Deletion request failed"}. The resource remains available so cleanup can be retried.`); }
    finally { if (isApiGenerationCurrent(generation)) setBusy(false); }
  }

  return <div className={`content-wrap detail-content ${styles.page}`}>
    <p><Link href={`/dashboard/projects/${projectId}/resources`}>← Project resources</Link></p>
    <header className="page-heading"><div><div className="eyebrow">PROJECT WORKSPACE / RESOURCE</div><h1>{data?.display_name ?? "Resource details"}</h1><p>Lifecycle state and configuration for this project resource.</p></div>{data && <div className={`actions ${styles.lifecycleActions}`}><span className={`status status-${data.status}`}>{data.status.replaceAll("_", " ")}</span>{canManageResource && <><button className="secondary-button" disabled={busy || data.status !== "ready"} onClick={() => void revealConnection()}>Connect</button><button className="secondary-button" disabled={busy || data.status !== "ready"} onClick={() => void openRenew()}>Extend lease</button><button className="secondary-button delete-action" disabled={busy || data.status === "deleting"} onClick={() => void deleteResource()}>{data.status === "cleanup_failed" ? "Retry cleanup" : data.status === "deleting" ? "Deletion tracked" : "Delete"}</button></>}</div>}</header>
    {error && <p className="alert error" role="alert">{error}<button className="secondary-button" onClick={() => setAttempt((value) => value + 1)}>Retry</button></p>}{notice && <p className="alert success" role="status">{notice}</p>}
    {loading ? <p role="status">Loading resource…</p> : error && !data ? <section className="panel"><p role="alert">{error}</p><button className="secondary-button" onClick={() => setAttempt((value) => value + 1)}>Retry</button></section> : data && <div className="grid cols2 resource-detail-grid">
      <section className="panel"><div className="panel-heading"><div><div className="eyebrow">RESOURCE CONFIGURATION</div><h2>Resource information</h2></div></div><dl className="detail-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>
      <section className="panel"><div className="panel-heading"><div><div className="eyebrow">LIFECYCLE</div><h2>Operation progress</h2></div><span className={`status status-${operation?.status ?? data.status}`}>{operation?.status ?? data.status}</span></div>
        {operation ? <><dl className="detail-facts"><div><dt>Action</dt><dd>{operation.action}</dd></div><div><dt>Latest status</dt><dd>{operation.status}</dd></div><div><dt>Attempt</dt><dd>{operation.attempts}</dd></div><div><dt>Updates</dt><dd>{pollCount.current < 12 ? "Checking status every 10 seconds" : "Automatic checks paused"}</dd></div>{operation.error_code && <div><dt>Error code</dt><dd>{operation.error_code}</dd></div>}</dl>{terminal.has(operation.status) && <button className="secondary-button" onClick={() => { pollCount.current = 0; setOperationRefresh((value) => value + 1); }}>Refresh operation status</button>}{pollCount.current >= 12 && !terminal.has(operation.status) && <button className="secondary-button" onClick={() => { pollCount.current = 0; setOperationRefresh((value) => value + 1); }}>Resume status checks</button>}</> : operationLoading ? <p role="status">Checking recent activity for an operation snapshot…</p> : operationError ? <p className="failure-line" role="alert">{operationError}</p> : <p className="identity-muted">No operation snapshot is currently available for this resource.</p>}
        {data.failure_code && <p className="failure-line" role="status">Resource needs attention · {data.failure_code}</p>}
      </section>
    </div>}
    {connection && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setConnection(null); }}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="resource-connection-title" tabIndex={-1}><button className="modal-close" onClick={() => setConnection(null)} aria-label="Close connection details">×</button><div className="eyebrow">SENSITIVE ACCESS</div><h2 id="resource-connection-title">Database connection</h2><p>Credentials remain in page memory and are cleared when you close this dialog.</p><div className="connection-facts"><span><small>HOST</small><b>{connection.host}</b></span><span><small>PORT</small><b>{connection.port}</b></span><span><small>DATABASE</small><b>{connection.database}</b></span><span><small>USER</small><b>{connection.user}</b></span></div><textarea className={styles.connectionText} readOnly value={connection.connection_string} aria-label="Database connection string" onFocus={(event) => event.currentTarget.select()} /><p>{connection.instructions}</p><div className="modal-footer"><button className="secondary-button" onClick={() => void navigator.clipboard.writeText(connection.connection_string).then(() => setNotice("Connection string copied. Handle it like a password."), () => setNotice("Clipboard access was blocked. Select and copy manually."))}>Copy connection</button><button className="primary-button" onClick={() => setConnection(null)}>Close</button></div></section></div>}
    {renewing && <div className="modal-backdrop"><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="resource-renew-title" tabIndex={-1}><button className="modal-close" onClick={() => setRenewing(false)} aria-label="Close lease form">×</button><div className="eyebrow">RESOURCE LIFECYCLE</div><h2 id="resource-renew-title">Extend lease</h2><p>The new expiry is measured from the resource creation time and must fit the catalog limit.</p><label>Total lease<select value={renewSeconds} onChange={(event) => setRenewSeconds(Number(event.target.value))}>{choices.map((seconds) => <option key={seconds} value={seconds}>{seconds / 3600} hours total</option>)}</select></label><p className="field-hint">New expiry: {data && dateTime(new Date(Date.parse(data.created_at) + renewSeconds * 1000).toISOString())}</p><div className="modal-footer"><button className="secondary-button" onClick={() => setRenewing(false)}>Cancel</button><button className="primary-button" disabled={busy || !choices.includes(renewSeconds)} onClick={() => void renew()}>{busy ? "Saving…" : "Update lease"}</button></div></section></div>}
  </div>;
}
