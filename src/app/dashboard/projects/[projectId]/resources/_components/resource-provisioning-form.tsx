"use client";

import { alertClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import type { AcceptedResourceOperation, ResourceOption, ResourceRequest } from "@/lib/api/contracts";
import { requestResource } from "@/lib/api/resources";
import { canRequestProjectResources } from "@/lib/project-access";
import { isSampleWorkspaceEnabled } from "@/lib/sample/session";
import { useWorkspace } from "@/providers/workspace-provider";

const optionKey = (option: ResourceOption) =>
  `${option.template_id}:${option.version}:${option.target_id}:${option.size.id}`;

const formatBytes = (value: number) =>
  value >= 1024 ** 3 ? `${Number((value / 1024 ** 3).toFixed(1))} GB` : `${Math.round(value / 1024 ** 2)} MB`;

export function ResourceProvisioningForm({
  options,
  catalogError,
  rememberOperation,
  refresh,
}: {
  options: ResourceOption[];
  catalogError: string;
  rememberOperation: (accepted: AcceptedResourceOperation) => void;
  refresh: () => Promise<void>;
}) {
  const { project, principal } = useWorkspace();
  const sampleMode = isSampleWorkspaceEnabled();
  const canRequestResources = canRequestProjectResources(project, principal);
  const [name, setName] = useState("");
  const [environment, setEnvironment] = useState("");
  const [optionValue, setOptionValue] = useState("");
  const [ttl, setTtl] = useState(14400);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [pendingRequest, setPendingRequest] = useState<{ body: string; key: string } | null>(null);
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
    if (sampleMode) {
      setActionError("The sample workspace is read only. This request was not sent to your backend.");
      return;
    }
    if (!project || !selectedOption?.requestable || !environment || !name.trim()) return;
    const request: ResourceRequest = {
      environment_id: environment,
      display_name: name.trim(),
      template_id: selectedOption.template_id,
      version: selectedOption.version,
      target_id: selectedOption.target_id,
      size_id: selectedOption.size.id,
      ttl_seconds: Math.min(ttl, selectedOption.max_lifetime_seconds),
    };
    const body = JSON.stringify(request);
    const pending = pendingRequest?.body === body ? pendingRequest : { body, key: crypto.randomUUID() };
    setPendingRequest(pending);
    setBusy(true);
    setNotice("");
    setActionError("");
    const generation = apiGeneration();
    const projectId = project.project_id;
    try {
      const accepted = await requestResource(projectId, pending.key, request);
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
    <>
      {actionError && (
        <p role="alert" className={alertClassName("error")}>
          {actionError}
          <button onClick={() => setActionError("")} aria-label="Dismiss">
            ×
          </button>
        </p>
      )}
      {notice && (
        <p role="status" className={alertClassName("success")}>
          {notice}
          <button onClick={() => setNotice("")} aria-label="Dismiss">
            ×
          </button>
        </p>
      )}
      <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none m-0 min-w-0 p-6 max-[680px]:p-4">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="m-0 text-[17px] leading-[22px]">Request a database</h2>
            <p className="m-0 mt-2 max-w-[600px] text-xs leading-[18px] text-ownlayer-muted">
              Select an approved catalog option. Capacity and availability come from the backend.
            </p>
          </div>
        </div>
        {!project?.environments.length && (
          <p className="mb-4 grid gap-1.5 rounded-md border border-ownlayer-border bg-ownlayer-warning-subtle p-[13px] text-[11px] text-ownlayer-muted">
            This project is not configured for self-service resources. Contact your platform administrator.
          </p>
        )}
        {options.length > 0 && options.every((item) => !item.requestable) && (
          <p className="mb-4 grid gap-1.5 rounded-md border border-ownlayer-border bg-ownlayer-surface-raised p-[13px] text-[11px] text-ownlayer-muted">
            Approved options are listed, but no verified database runtime is currently available.
          </p>
        )}
        {catalogError && (
          <p
            role="alert"
            className="mb-[9px] rounded-[5px] border border-ownlayer-border bg-ownlayer-danger-subtle px-[11px] py-[9px] text-[11px] text-ownlayer-danger wrap-anywhere"
          >
            Catalog unavailable: {catalogError}
          </p>
        )}
        {canRequestResources ? (
          <form
            className="grid min-w-0 gap-3 [&_label]:grid [&_label]:min-w-0 [&_label]:gap-1.5 [&_label]:text-xs [&_label]:leading-[17px] [&_input]:h-[42px] [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-ownlayer-border [&_input]:bg-ownlayer-surface [&_input]:px-[11px] [&_input]:text-xs [&_input]:text-ownlayer-text [&_select]:h-[42px] [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-ownlayer-border [&_select]:bg-ownlayer-surface [&_select]:px-[11px] [&_select]:text-xs [&_select]:text-ownlayer-text [&_.field-hint]:text-[10px] [&_.field-hint]:leading-[15px] [&_.field-hint]:text-ownlayer-muted"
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
              <div className="mb-2 grid min-w-0 grid-cols-3 gap-2 rounded-lg bg-ownlayer-subtle p-3">
                <span className="grid min-w-0 min-h-[54px] content-center gap-1 rounded-lg border border-ownlayer-border p-2.5 text-[10px] text-ownlayer-muted">
                  <small className="text-[10px] text-ownlayer-muted">vCPU</small>
                  <b className="text-[15px] text-ownlayer-text">{selectedOption.size.cpu_millis / 1000}</b>
                </span>
                <span className="grid min-w-0 min-h-[54px] content-center gap-1 rounded-lg border border-ownlayer-border p-2.5 text-[10px] text-ownlayer-muted">
                  <small className="text-[10px] text-ownlayer-muted">Memory</small>
                  <b className="text-[15px] text-ownlayer-text">
                    {formatBytes(selectedOption.size.memory_bytes)}
                  </b>
                </span>
                <span className="grid min-w-0 min-h-[54px] content-center gap-1 rounded-lg border border-ownlayer-border p-2.5 text-[10px] text-ownlayer-muted">
                  <small className="text-[10px] text-ownlayer-muted">Storage</small>
                  <b className="text-[15px] text-ownlayer-text">
                    {formatBytes(selectedOption.size.storage_bytes)}
                  </b>
                </span>
              </div>
            )}
            <div className="grid min-w-0 grid-cols-2 gap-3 max-[680px]:grid-cols-1">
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
            <div className="grid min-w-0 justify-items-start gap-2.5">
              <div
                className="grid min-w-0 w-full gap-1 rounded-lg bg-ownlayer-warning-subtle p-3 text-[11px] leading-4 text-ownlayer-text"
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
                className={buttonClassName("primary", "w-[208px] max-[680px]:w-full")}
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
          <p className="mb-4 grid gap-1.5 rounded-md border border-ownlayer-border bg-ownlayer-surface-raised p-[13px] text-[11px] text-ownlayer-muted">
            Your project role does not include resource request access.
          </p>
        )}
      </section>
    </>
  );
}
