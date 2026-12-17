"use client";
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
    <div className="content-wrap">
      <header className="page-heading mb-5 max-[640px]:mb-[15px] [&>div>h1]:mb-5 [&>div>p]:text-sm [&>div>p]:leading-[22px]">
        <div>
          <h1>Delivery</h1>
          <p>Customer-owned GitHub Actions workflows and immutable release history.</p>
        </div>
      </header>
      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="alert success" role="status">
          {notice}
        </p>
      )}
      {repository && <ManagedDelivery repository={repository} isProjectAdmin={isProjectAdmin} />}
      {repositories.length > 0 && (
        <details className="mt-5 border-t border-ownlayer-border pt-0 [&>summary]:cursor-pointer [&>summary]:py-[14px] [&>summary]:text-[13px] [&>summary]:text-ownlayer-muted [&[open]>summary]:mb-3">
          <summary>Provider workflows and deployment history</summary>
          <section className="panel">
            <div className="panel-heading">
              <div>
                <div className="eyebrow">GITHUB ACTIONS</div>
                <h2>Repository delivery</h2>
              </div>
              <button
                className="secondary-button"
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
              <p className="empty-state">Connect a repository before viewing delivery data.</p>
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
                  className="tabs"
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
                      className={tab === item.id ? "active" : ""}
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
                        <div className="table-scroll">
                          <table>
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
                        <p className="empty-state">No workflows were returned for this repository.</p>
                      )}
                      {canDispatch ? (
                        <div className="workflow-dispatch max-w-[720px] max-[640px]:max-w-none">
                          <h3>Dispatch workflow</h3>
                          <form className="request-form" onSubmit={dispatch}>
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
                            <button className="primary-button" disabled={busy || !workflowId}>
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
                      <div className="table-scroll">
                        <table>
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
                      <p className="empty-state">No workflow runs to show.</p>
                    )
                  ) : deployments.length ? (
                    <div className="table-scroll">
                      <table>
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
                    <p className="empty-state">No deployments reported for this repository.</p>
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
