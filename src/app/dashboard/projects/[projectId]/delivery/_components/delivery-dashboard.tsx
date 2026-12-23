"use client";

import { alertClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import { requestFormClassName } from "@/components/ui/form-layout";
import { EmptyState } from "@/components/ui/empty-state";
import { moveTabWithArrowKeys } from "@/components/ui/tab-keyboard";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import { dispatchWorkflow, listDeployments, listWorkflowRuns, listWorkflows } from "@/lib/api/delivery";
import { listRepositories } from "@/lib/api/repositories";
import { useWorkspace } from "@/providers/workspace-provider";
import type {
  ProjectRepository as Repository,
  Workflow,
  WorkflowRun as Run,
  Deployment,
} from "@/lib/api/contracts";
import { ManagedDelivery } from "./managed-delivery";
import { hasProjectAdminAccess } from "@/lib/project-access";
import { StatusBadge, statusBadgeVariant } from "@/components/ui/status-badge";
type Tab = "workflows" | "runs" | "deployments";

export function DeliveryDashboard() {
  const { project, principal } = useWorkspace();
  const projectId = project?.project_id ?? "";
  const isProjectAdmin = hasProjectAdminAccess(project, principal);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [selectedRepositoryId, setSelectedRepositoryId] = useState("");
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [workflowId, setWorkflowId] = useState("");
  const [branch, setBranch] = useState("");
  const [inputsText, setInputsText] = useState("{}");
  const [tab, setTab] = useState<Tab>("runs");
  const [loadingRepositories, setLoadingRepositories] = useState(true);
  const [loadingDelivery, setLoadingDelivery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selectionVersion = useRef(0);
  const repository = useMemo(
    () => repositories.find((item) => item.id === selectedRepositoryId),
    [repositories, selectedRepositoryId],
  );
  const canDispatch = repository?.capabilities
    ? repository.capabilities.can_dispatch_workflows
    : isProjectAdmin;

  const loadRepositories = useCallback(
    async (signal?: AbortSignal) => {
      if (!projectId) return [];
      const generation = apiGeneration();
      setLoadingRepositories(true);
      try {
        const rows = await listRepositories(projectId, signal);
        if (!isApiGenerationCurrent(generation)) return [];
        setRepositories(rows);
        setSelectedRepositoryId((current) =>
          rows.some((item) => item.id === current) ? current : (rows[0]?.id ?? ""),
        );
        setError("");
        return rows;
      } catch (cause) {
        if (!isStaleRequest(cause) && !signal?.aborted && isApiGenerationCurrent(generation))
          setError(cause instanceof Error ? cause.message : "Unable to load project repositories");
        return [];
      } finally {
        if (!signal?.aborted && isApiGenerationCurrent(generation)) setLoadingRepositories(false);
      }
    },
    [projectId],
  );

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void loadRepositories(controller.signal);
    });
    return () => controller.abort();
  }, [loadRepositories]);

  const loadDelivery = useCallback(
    async (signal?: AbortSignal, repositoryId = selectedRepositoryId) => {
      const version = selectionVersion.current;
      if (!projectId || !repositoryId) {
        setWorkflows([]);
        setRuns([]);
        setDeployments([]);
        setLoadingDelivery(false);
        return;
      }
      const generation = apiGeneration();
      setLoadingDelivery(true);
      setError("");
      const results = await Promise.allSettled([
        listWorkflows(projectId, repositoryId, signal),
        listWorkflowRuns(projectId, repositoryId, signal),
        listDeployments(projectId, repositoryId, signal),
      ]);
      if (
        signal?.aborted ||
        !isApiGenerationCurrent(generation) ||
        version !== selectionVersion.current ||
        repositoryId !== selectedRepositoryId
      )
        return;
      const [workflowResult, runResult, deploymentResult] = results;
      setWorkflows(workflowResult.status === "fulfilled" ? workflowResult.value : []);
      setRuns(runResult.status === "fulfilled" ? runResult.value : []);
      setDeployments(deploymentResult.status === "fulfilled" ? deploymentResult.value : []);
      setWorkflowId((current) =>
        workflowResult.status === "fulfilled" && workflowResult.value.some((item) => item.id === current)
          ? current
          : workflowResult.status === "fulfilled"
            ? (workflowResult.value[0]?.id ?? "")
            : "",
      );
      setError(
        results.every((result) => result.status === "rejected")
          ? "Delivery data is unavailable for this repository."
          : results.some((result) => result.status === "rejected")
            ? "Some provider delivery data could not be loaded."
            : "",
      );
      setLoadingDelivery(false);
    },
    [projectId, selectedRepositoryId],
  );

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void loadDelivery(controller.signal);
    });
    return () => controller.abort();
  }, [loadDelivery]);

  async function dispatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canDispatch || !selectedRepositoryId || !workflowId) return;
    let inputs: Record<string, string>;
    try {
      const parsed: unknown = JSON.parse(inputsText);
      if (
        !parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed) ||
        Object.values(parsed).some((value) => typeof value !== "string") ||
        Object.keys(parsed).length > 20
      )
        throw new Error("Inputs must be a JSON object with up to 20 string values.");
      inputs = parsed as Record<string, string>;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Workflow inputs must be valid JSON.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const submittedProjectId = projectId;
      const submittedRepositoryId = selectedRepositoryId;
      const submittedSelectionVersion = selectionVersion.current;
      await dispatchWorkflow(
        projectId,
        selectedRepositoryId,
        workflowId,
        branch || repository?.default_branch || "",
        inputs,
      );
      setNotice("Workflow dispatch accepted by the provider. Run status will update when GitHub reports it.");
      if (
        projectId === submittedProjectId &&
        selectedRepositoryId === submittedRepositoryId &&
        selectionVersion.current === submittedSelectionVersion
      )
        await loadDelivery(undefined, submittedRepositoryId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Workflow dispatch failed");
    } finally {
      setBusy(false);
    }
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "workflows", label: "Workflows" },
    { id: "runs", label: "Workflow runs" },
    { id: "deployments", label: "Deployments" },
  ];
  return (
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10">
      <header className="flex items-start justify-between gap-[18px] max-[740px]:flex-wrap [&>div>h1]:mb-[7px] [&>div>h1]:text-[29px] [&>div>h1]:font-semibold [&>div>h1]:leading-[35px] [&>div>p]:m-0 [&>div>p]:max-w-[660px] [&>div>p]:text-[13px] [&>div>p]:text-ownlayer-muted mb-5 max-[640px]:mb-[15px] [&>div>h1]:mb-5 [&>div>p]:text-sm [&>div>p]:leading-[22px]">
        <div>
          <h1>Delivery</h1>
          <p>Customer-owned GitHub Actions workflows and immutable release history.</p>
        </div>
      </header>
      {error && (
        <p className={alertClassName("error")} role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className={alertClassName("success")} role="status">
          {notice}
        </p>
      )}
      {repository && <ManagedDelivery repository={repository} isProjectAdmin={isProjectAdmin} />}
      {repositories.length > 0 && (
        <details className="mt-5 border-t border-ownlayer-border pt-0 [&>summary]:cursor-pointer [&>summary]:py-[14px] [&>summary]:text-[13px] [&>summary]:text-ownlayer-muted [&[open]>summary]:mb-3">
          <summary>Provider workflows and deployment history</summary>
          <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5">
            <div className="flex items-center justify-between gap-3 mb-[17px]">
              <div>
                <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
                  GITHUB ACTIONS
                </div>
                <h2 className="m-0">Repository delivery</h2>
              </div>
              <button
                className={buttonClassName("secondary")}
                onClick={async () => {
                  const rows = await loadRepositories();
                  if (rows.some((item) => item.id === selectedRepositoryId))
                    await loadDelivery(undefined, selectedRepositoryId);
                }}
              >
                Refresh
              </button>
            </div>
            {loadingRepositories ? (
              <p role="status">Loading repositories…</p>
            ) : !repositories.length ? (
              <EmptyState>Connect a repository before viewing delivery data.</EmptyState>
            ) : (
              <label>
                Repository
                <select
                  value={selectedRepositoryId}
                  onChange={(event) => {
                    selectionVersion.current += 1;
                    setSelectedRepositoryId(event.target.value);
                    setBranch(
                      repositories.find((item) => item.id === event.target.value)?.default_branch ?? "",
                    );
                  }}
                >
                  <option value="">Select repository</option>
                  {repositories.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.slug}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {repositories.length > 0 && (
              <>
                <div
                  className="my-[18px] flex gap-5 overflow-x-auto border-b border-ownlayer-border"
                  role="tablist"
                  aria-label="Delivery views"
                  onKeyDown={moveTabWithArrowKeys}
                >
                  {tabs.map((item) => (
                    <button
                      key={item.id}
                      id={`delivery-tab-${item.id}`}
                      type="button"
                      role="tab"
                      aria-selected={tab === item.id}
                      aria-controls={`delivery-panel-${item.id}`}
                      tabIndex={tab === item.id ? 0 : -1}
                      className="shrink-0 border-0 border-b-2 border-b-transparent bg-transparent px-0 pt-2.5 pb-[11px] text-xs whitespace-nowrap text-ownlayer-muted aria-selected:border-b-ownlayer-brand aria-selected:text-ownlayer-text focus-visible:outline-offset-[-2px]"
                      onClick={() => setTab(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <div
                  className="min-w-0"
                  id={`delivery-panel-${tab}`}
                  role="tabpanel"
                  aria-labelledby={`delivery-tab-${tab}`}
                  tabIndex={0}
                >
                  {loadingDelivery ? (
                    <p role="status">Loading provider delivery data…</p>
                  ) : tab === "workflows" ? (
                    <>
                      {workflows.length ? (
                        <div className="w-full max-w-full overflow-x-auto overscroll-x-contain">
                          <table className="w-full border-collapse text-left whitespace-nowrap [&_th]:border-b [&_th]:border-ownlayer-border [&_th]:bg-ownlayer-surface [&_th]:px-[13px] [&_th]:py-[11px] [&_th]:text-[11px] [&_th]:font-[550] [&_th]:text-ownlayer-muted [&_td]:border-b [&_td]:border-ownlayer-border [&_td]:px-[13px] [&_td]:py-[11px] [&_td]:text-xs [&_tbody_tr:hover_td]:bg-ownlayer-surface-hover/65">
                            <thead>
                              <tr>
                                <th>Workflow</th>
                                <th>State</th>
                                <th>Provider</th>
                              </tr>
                            </thead>
                            <tbody>
                              {workflows.map((item) => (
                                <tr key={item.id}>
                                  <td>{item.name}</td>
                                  <td>{item.state}</td>
                                  <td>
                                    <a href={item.html_url} target="_blank" rel="noreferrer">
                                      Open ↗
                                    </a>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <EmptyState>No workflows were returned for this repository.</EmptyState>
                      )}
                      {canDispatch ? (
                        <div className="mt-5 max-w-[720px] border-t border-ownlayer-border pt-[17px] max-[640px]:max-w-none [&_h3]:mb-3">
                          <h3>Dispatch workflow</h3>
                          <form className={requestFormClassName()} onSubmit={dispatch}>
                            <label>
                              Workflow
                              <select
                                value={workflowId}
                                onChange={(event) => setWorkflowId(event.target.value)}
                              >
                                <option value="">Select workflow</option>
                                {workflows.map((item) => (
                                  <option value={item.id} key={item.id}>
                                    {item.name} · {item.state}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              Branch
                              <input
                                value={branch || repository?.default_branch || ""}
                                onChange={(event) => setBranch(event.target.value)}
                                required
                              />
                            </label>
                            <label>
                              Inputs (JSON object)
                              <textarea
                                rows={4}
                                value={inputsText}
                                onChange={(event) => setInputsText(event.target.value)}
                                aria-describedby="workflow-input-hint"
                              />
                            </label>
                            <small id="workflow-input-hint">
                              Use up to 20 string values matching workflow input names.
                            </small>
                            <button className={buttonClassName("primary")} disabled={busy || !workflowId}>
                              Dispatch workflow
                            </button>
                          </form>
                        </div>
                      ) : (
                        <p className="field-hint">
                          Dispatch requires administrator access or explicit repository editor access. The
                          current session does not expose the repository role, so dispatch is available here
                          only to project administrators.
                        </p>
                      )}
                    </>
                  ) : tab === "runs" ? (
                    runs.length ? (
                      <div className="w-full max-w-full overflow-x-auto overscroll-x-contain">
                        <table className="w-full border-collapse text-left whitespace-nowrap [&_th]:border-b [&_th]:border-ownlayer-border [&_th]:bg-ownlayer-surface [&_th]:px-[13px] [&_th]:py-[11px] [&_th]:text-[11px] [&_th]:font-[550] [&_th]:text-ownlayer-muted [&_td]:border-b [&_td]:border-ownlayer-border [&_td]:px-[13px] [&_td]:py-[11px] [&_td]:text-xs [&_tbody_tr:hover_td]:bg-ownlayer-surface-hover/65">
                          <thead>
                            <tr>
                              <th>Workflow</th>
                              <th>Status</th>
                              <th>Branch</th>
                              <th>Commit</th>
                              <th>Created</th>
                              <th>Provider</th>
                            </tr>
                          </thead>
                          <tbody>
                            {runs.map((run) => (
                              <tr key={run.id}>
                                <td>
                                  <Link
                                    href={`/dashboard/projects/${projectId}/delivery/${selectedRepositoryId}/runs/${run.id}`}
                                  >
                                    {run.workflow_name}
                                  </Link>
                                </td>
                                <td>
                                  <StatusBadge
                                    variant="resource"
                                    status={statusBadgeVariant(run.conclusion ?? run.status)}
                                  >
                                    {run.status}
                                    {run.conclusion ? ` · ${run.conclusion}` : ""}
                                  </StatusBadge>
                                </td>
                                <td>{run.branch}</td>
                                <td className="mono">{run.commit_sha.slice(0, 8)}</td>
                                <td>{new Date(run.created_at).toLocaleString()}</td>
                                <td>
                                  <a href={run.web_url} target="_blank" rel="noreferrer">
                                    Open ↗
                                  </a>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <EmptyState>No workflow runs to show.</EmptyState>
                    )
                  ) : deployments.length ? (
                    <div className="w-full max-w-full overflow-x-auto overscroll-x-contain">
                      <table className="w-full border-collapse text-left whitespace-nowrap [&_th]:border-b [&_th]:border-ownlayer-border [&_th]:bg-ownlayer-surface [&_th]:px-[13px] [&_th]:py-[11px] [&_th]:text-[11px] [&_th]:font-[550] [&_th]:text-ownlayer-muted [&_td]:border-b [&_td]:border-ownlayer-border [&_td]:px-[13px] [&_td]:py-[11px] [&_td]:text-xs [&_tbody_tr:hover_td]:bg-ownlayer-surface-hover/65">
                        <thead>
                          <tr>
                            <th>Environment</th>
                            <th>Status</th>
                            <th>Ref</th>
                            <th>Commit</th>
                            <th>Created</th>
                            <th>Provider</th>
                          </tr>
                        </thead>
                        <tbody>
                          {deployments.map((deployment) => (
                            <tr key={deployment.id}>
                              <td>
                                <Link
                                  href={`/dashboard/projects/${projectId}/delivery/${selectedRepositoryId}/deployments/${encodeURIComponent(deployment.id)}`}
                                >
                                  {deployment.environment}
                                </Link>
                              </td>
                              <td>{deployment.state}</td>
                              <td>{deployment.ref}</td>
                              <td className="mono">{deployment.commit_sha.slice(0, 8)}</td>
                              <td>{new Date(deployment.created_at).toLocaleString()}</td>
                              <td>
                                {deployment.web_url ? (
                                  <a href={deployment.web_url} target="_blank" rel="noreferrer">
                                    Open ↗
                                  </a>
                                ) : (
                                  "—"
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <EmptyState>No deployments reported for this repository.</EmptyState>
                  )}
                </div>
              </>
            )}
          </section>
        </details>
      )}
    </div>
  );
}
