"use client";
import "./resource-presentation.module.css";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useCurrentMinute } from "@/components/ui/use-current-minute";
import Link from "next/link";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import type { ResourceOption } from "@/lib/api/contracts";
import { useWorkspace } from "@/providers/workspace-provider";
import { useResources } from "./use-resources";
import { StatusBadge } from "@/components/ui/status-badge";
import { requestResource } from "@/lib/api/resources";
import { isSampleWorkspaceEnabled } from "@/lib/api/sample-workspace";
type PendingRequest = {
  body: string;
  key: string;
};

const optionKey = (option: ResourceOption) =>
  `${option.template_id}:${option.version}:${option.target_id}:${option.size.id}`;
const formatRemaining = (value: string, now: number) => {
  const remaining = Date.parse(value) - now;
  if (remaining <= 0) return "Expired";
  const minutes = Math.floor(remaining / 60_000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days) return `Expires in ${days}d ${hours % 24}h`;
  if (hours) return `Expires in ${hours}h ${minutes % 60}m`;
  return `Expires in ${minutes}m`;
};
const formatBytes = (value: number) =>
  value >= 1024 ** 3 ? `${Number((value / 1024 ** 3).toFixed(1))} GB` : `${Math.round(value / 1024 ** 2)} MB`;
export function ResourceDashboard() {
  const { project, principal } = useWorkspace();
  const sampleMode = isSampleWorkspaceEnabled();
  const now = useCurrentMinute();
  const projectRole = principal?.memberships.find(
    (membership) => membership.project_id === project?.project_id,
  )?.role;
  const canRequestResources = ["admin", "developer"].includes(projectRole ?? "");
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
    rememberOperation,
    retryStream,
  } = useResources();
  const [name, setName] = useState("");
  const [environment, setEnvironment] = useState("");
  const [optionValue, setOptionValue] = useState("");
  const [ttl, setTtl] = useState(14400);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [pendingRequest, setPendingRequest] = useState<PendingRequest | null>(null);
  const mounted = useRef(false);
  const selectedOption = useMemo(
    () => options.find((option) => optionKey(option) === optionValue),
    [options, optionValue],
  );
  const displayedName = sampleMode && !name ? "checkout-feature-test" : name;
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
  async function createResource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sampleMode) {
      setActionError("The sample workspace is read only. This request was not sent to your backend.");
      return;
    }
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
  return (
    <div className="content-wrap resource-dashboard grid gap-4">
      <header className="page-heading mb-0 [&>div>h1]:mb-[7px] [&>div>p]:text-sm [&>div>p]:leading-[22px]">
        <div>
          <h1>Temporary resources</h1>
          <p>Request approved development databases and track their lifecycle.</p>
        </div>
      </header>
      {actionError && (
        <p role="alert" className="alert error">
          {actionError}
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
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(250px,0.98fr)] items-start gap-6 max-[900px]:grid-cols-1">
        <section className="panel m-0 min-w-0 p-6 max-[680px]:p-4">
          <div className="panel-heading mb-4">
            <div>
              <h2 className="m-0 text-[17px] leading-[22px]">Request a database</h2>
              <p className="mt-2 max-w-[600px] text-xs leading-[18px] text-ownlayer-muted">
                Select an approved catalog option. Capacity and availability come from the backend.
              </p>
            </div>
          </div>
          {!project?.environments.length && (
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
            <form
              className="grid gap-3 [&_label]:grid [&_label]:min-w-0 [&_label]:gap-1.5 [&_label]:text-xs [&_label]:leading-[17px] [&_input]:h-[42px] [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-ownlayer-border [&_input]:bg-ownlayer-surface [&_input]:px-[11px] [&_input]:text-xs [&_input]:text-ownlayer-text [&_select]:h-[42px] [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-ownlayer-border [&_select]:bg-ownlayer-surface [&_select]:px-[11px] [&_select]:text-xs [&_select]:text-ownlayer-text [&_.field-hint]:text-[10px] [&_.field-hint]:leading-[15px] [&_.field-hint]:text-ownlayer-muted"
              onSubmit={createResource}
            >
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
                <span className="field-hint">Approved option from the resource catalog.</span>
              </label>
              {selectedOption && (
                <div className="mb-2 grid grid-cols-3 gap-2 rounded-lg bg-ownlayer-subtle p-3">
                  <span className="grid min-h-[54px] content-center gap-1 rounded-lg border border-ownlayer-border p-2.5 text-[10px] text-ownlayer-muted">
                    <small className="text-[10px] text-ownlayer-muted">vCPU</small>
                    <b className="text-[15px] text-ownlayer-text">{selectedOption.size.cpu_millis / 1000}</b>
                  </span>
                  <span className="grid min-h-[54px] content-center gap-1 rounded-lg border border-ownlayer-border p-2.5 text-[10px] text-ownlayer-muted">
                    <small className="text-[10px] text-ownlayer-muted">Memory</small>
                    <b className="text-[15px] text-ownlayer-text">
                      {formatBytes(selectedOption.size.memory_bytes)}
                    </b>
                  </span>
                  <span className="grid min-h-[54px] content-center gap-1 rounded-lg border border-ownlayer-border p-2.5 text-[10px] text-ownlayer-muted">
                    <small className="text-[10px] text-ownlayer-muted">Storage</small>
                    <b className="text-[15px] text-ownlayer-text">
                      {formatBytes(selectedOption.size.storage_bytes)}
                    </b>
                  </span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 max-[680px]:grid-cols-1">
                <label>
                  Resource name
                  <input
                    required
                    maxLength={100}
                    value={displayedName}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="e.g. checkout-feature-test"
                  />
                  <span className="field-hint">Required · Max 100 characters</span>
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
                  <span className="field-hint">Project environment</span>
                </label>
              </div>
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
              <div className="grid justify-items-start gap-2.5">
                <div
                  className="grid w-full gap-1 rounded-lg bg-ownlayer-warning-subtle p-3 text-[11px] leading-4 text-ownlayer-text"
                  role="note"
                >
                  <strong className="text-xs text-ownlayer-warning">Temporary data</strong>
                  <span>The database and stored data are removed at expiry.</span>
                </div>
                {sampleMode && (
                  <p className="m-0 text-[11px] leading-4 text-ownlayer-muted" role="status">
                    Sample workspace is read only. Requests are disabled.
                  </p>
                )}
                <button
                  className="primary-button w-[208px] max-[680px]:w-full"
                  type="submit"
                  disabled={
                    sampleMode ||
                    busy ||
                    !project?.environments.length ||
                    !environment ||
                    !name.trim() ||
                    !selectedOption?.requestable
                  }
                >
                  {busy ? "Working…" : "Request database"}
                </button>
              </div>
            </form>
          ) : (
            <p className="notice-box muted">Your project role does not include resource request access.</p>
          )}
        </section>
        <aside className="grid min-w-0 content-start gap-4">
          <section className="panel m-0 min-w-0 p-6 max-[680px]:p-4">
            <div className="panel-heading mb-4">
              <div>
                <h2 className="m-0 text-[17px] leading-[22px]">Active resources</h2>
              </div>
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
            <div className="grid gap-3">
              {resources.map((resource) => {
                return (
                  <article
                    className="grid min-w-0 gap-1.5 rounded-lg border border-ownlayer-border bg-ownlayer-background p-3"
                    key={resource.id}
                  >
                    <div className="grid items-start gap-1.5">
                      <div className="min-w-0">
                        <Link href={`/dashboard/projects/${project?.project_id}/resources/${resource.id}`}>
                          <strong className="break-words text-xs font-medium text-ownlayer-text">
                            {resource.display_name}
                          </strong>
                        </Link>
                      </div>
                      <StatusBadge
                        className="w-[120px] min-h-8 justify-self-start"
                        indicator={false}
                        variant="resource"
                        status={resource.status}
                      >
                        {resource.status === "ready" ? "✓ Ready" : resource.status.replaceAll("_", " ")}
                      </StatusBadge>
                    </div>
                    <p className="m-0 text-[11px] leading-4 text-ownlayer-muted">
                      {project?.environments.find((item) => item.id === resource.environment_id)?.name ??
                        "Environment"}{" "}
                      · {resource.template_id.replaceAll("_", " ")} · {resource.size_id}
                    </p>
                    <p className="m-0 text-[11px] leading-4 text-ownlayer-text">
                      {formatRemaining(resource.expires_at, now)}
                    </p>
                    {operations[resource.id] && (
                      <div className={`operation-line operation-${operations[resource.id].status}`}>
                        Operation {operations[resource.id].action} · {operations[resource.id].status}
                        {operations[resource.id].error_code
                          ? ` · ${operations[resource.id].error_code}`
                          : ""}{" "}
                        · attempt {operations[resource.id].attempts} · updates{" "}
                        {streamStates[operations[resource.id].id] ?? "not connected"}
                        {["unavailable", "timed out"].includes(streamStates[operations[resource.id].id]) && (
                          <button type="button" onClick={() => retryStream(operations[resource.id].id)}>
                            Retry updates
                          </button>
                        )}
                      </div>
                    )}
                    {resource.failure_code && (
                      <div className="failure-line" role="status">
                        Provisioning or cleanup needs attention · {resource.failure_code}. The resource
                        remains tracked.
                      </div>
                    )}
                    <Link
                      className="mt-2 flex min-h-11 w-[152px] items-center justify-center rounded-lg border border-ownlayer-border bg-ownlayer-surface text-xs font-medium text-ownlayer-text no-underline"
                      href={`/dashboard/projects/${project?.project_id}/resources/${resource.id}`}
                    >
                      View resource
                    </Link>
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
          <section
            className="panel m-0 px-6 py-[18px] [&>h2]:m-0 [&>h2]:text-[17px] [&>p]:mt-2 [&>p]:text-xs [&>p]:leading-[18px] [&>p]:text-ownlayer-muted"
            aria-labelledby="lease-policy-title"
          >
            <h2 id="lease-policy-title">Lease policy</h2>
            <p>Choose a permitted lifetime. You can extend a ready resource within the catalog limit.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
