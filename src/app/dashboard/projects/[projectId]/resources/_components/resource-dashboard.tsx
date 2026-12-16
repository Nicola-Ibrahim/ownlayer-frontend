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
    <div className="content-wrap resource-route">
      <header className="page-heading">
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
      <div className="dashboard-grid">
        <section className="panel request-panel">
          <div className="panel-heading">
            <div>
              <h2>Request a database</h2>
              <p>Select an approved catalog option. Capacity and availability come from the backend.</p>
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
                <span className="field-hint">Approved option from the resource catalog.</span>
              </label>
              {selectedOption && (
                <div className="option-specs">
                  <span>
                    <small>vCPU</small>
                    <b>{selectedOption.size.cpu_millis / 1000}</b>
                  </span>
                  <span>
                    <small>Memory</small>
                    <b>{formatBytes(selectedOption.size.memory_bytes)}</b>
                  </span>
                  <span>
                    <small>Storage</small>
                    <b>{formatBytes(selectedOption.size.storage_bytes)}</b>
                  </span>
                </div>
              )}
              <div className="resource-fields">
                <label>
                  Resource name
                  <input
                    required
                    maxLength={100}
                    value={name}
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
              <div className="form-footer">
                <div className="policy-note" role="note">
                  <strong>Temporary data</strong>
                  <span>The database and stored data are removed at expiry.</span>
                </div>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={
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
        <aside className="resource-aside">
          <section className="panel resources-panel">
            <div className="panel-heading resources-heading">
              <div>
                <h2>Active resources</h2>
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
            <div className="resource-list">
              {resources.map((resource) => {
                return (
                  <article className="resource-card" key={resource.id}>
                    <div className="resource-card-top">
                      <div className="resource-title">
                        <Link href={`/dashboard/projects/${project?.project_id}/resources/${resource.id}`}>
                          <strong>{resource.display_name}</strong>
                        </Link>
                      </div>
                      <StatusBadge variant="resource" status={resource.status}>
                        {resource.status === "ready" ? "✓ Ready" : resource.status.replaceAll("_", " ")}
                      </StatusBadge>
                    </div>
                    <p className="resource-description">
                      {project?.environments.find((item) => item.id === resource.environment_id)?.name ??
                        "Environment"}{" "}
                      · {resource.template_id.replaceAll("_", " ")} · {resource.size_id}
                    </p>
                    <p className="resource-expiry">{formatRemaining(resource.expires_at, now)}</p>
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
                      className="resource-view"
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
          <section className="panel lease-policy" aria-labelledby="lease-policy-title">
            <h2 id="lease-policy-title">Lease policy</h2>
            <p>Choose a permitted lifetime. You can extend a ready resource within the catalog limit.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
