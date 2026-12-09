"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import { actOnWorkflowRun, getWorkflowRun, getWorkflowRunLogs } from "@/lib/api/delivery";
import { getRepository } from "@/lib/api/repositories";
import { useWorkspace } from "@/providers/workspace-provider";
import type { ProjectRepository, WorkflowRun, WorkflowRunLog } from "@/lib/api/contracts";

const activeRunStates = new Set(["queued", "in_progress", "waiting", "requested", "pending"]);

export function WorkflowRunDetail({ repositoryId, runId }: { repositoryId: string; runId: string }) {
  const { project, principal } = useWorkspace();
  const projectId = project?.project_id ?? "";
  const isProjectAdmin =
    principal?.memberships.some(
      (membership) => membership.project_id === projectId && membership.role === "admin",
    ) ?? false;
  const [run, setRun] = useState<WorkflowRun | null>(null);
  const [repository, setRepository] = useState<ProjectRepository | null>(null);
  const [logs, setLogs] = useState<WorkflowRunLog[]>([]);
  const [error, setError] = useState("");
  const [logsError, setLogsError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [pollRounds, setPollRounds] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);
  const sequenceRef = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    const generation = apiGeneration();
    void getRepository(projectId, repositoryId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted && isApiGenerationCurrent(generation)) setRepository(result);
      })
      .catch(() => {
        if (!controller.signal.aborted && isApiGenerationCurrent(generation)) setRepository(null);
      });
    return () => controller.abort();
  }, [projectId, repositoryId]);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const sequence = ++sequenceRef.current;
    const generation = apiGeneration();
    const current = () =>
      !controller.signal.aborted && sequenceRef.current === sequence && isApiGenerationCurrent(generation);
    const [detail, output] = await Promise.allSettled([
      getWorkflowRun(projectId, repositoryId, runId, controller.signal),
      getWorkflowRunLogs(projectId, repositoryId, runId, controller.signal),
    ]);
    if (!current()) return;
    if (detail.status === "fulfilled") {
      setRun(detail.value);
      setError("");
    } else if (!isStaleRequest(detail.reason))
      setError(detail.reason instanceof Error ? detail.reason.message : "Unable to load workflow run");
    if (output.status === "fulfilled") {
      setLogs(output.value);
      setLogsError("");
    } else if (!isStaleRequest(output.reason)) {
      setLogs([]);
      setLogsError(output.reason instanceof Error ? output.reason.message : "Unable to load workflow logs");
    }
  }, [projectId, repositoryId, runId]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void load();
    });
    return () => {
      active = false;
      controllerRef.current?.abort();
      sequenceRef.current += 1;
    };
  }, [load]);
  const runStatus = run?.status;
  const canRetryRun = isProjectAdmin || repository?.capabilities?.can_retry_workflows === true;
  const canCancelRun = isProjectAdmin || repository?.capabilities?.can_cancel_workflows === true;
  useEffect(() => {
    if (!runStatus || !activeRunStates.has(runStatus) || pollRounds >= 12) return;
    const timer = window.setTimeout(() => {
      setPollRounds((value) => value + 1);
      if (pollRounds === 11)
        setNotice("Automatic refresh paused after two minutes. Use Refresh to check again.");
      void load();
    }, 10_000);
    return () => window.clearTimeout(timer);
  }, [runStatus, pollRounds, load]);

  async function action(kind: "retry" | "cancel") {
    if (kind === "retry" ? !canRetryRun : !canCancelRun) return;
    setBusy(true);
    setError("");
    const generation = apiGeneration();
    try {
      await actOnWorkflowRun(projectId, repositoryId, runId, kind);
      if (!isApiGenerationCurrent(generation)) return;
      setNotice(`${kind === "retry" ? "Retry" : "Cancellation"} accepted by GitHub.`);
      void load();
    } catch (cause) {
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setError(cause instanceof Error ? cause.message : "Workflow action failed");
    } finally {
      if (isApiGenerationCurrent(generation)) setBusy(false);
    }
  }

  const cancelable = !!run && activeRunStates.has(run.status);
  const retryable = run?.status === "completed" && run.conclusion !== "success";
  return (
    <div className="content-wrap">
      <p>
        <Link href={`/dashboard/projects/${projectId}/delivery`}>← Delivery</Link>
      </p>
      {error && (
        <p className="alert error" role="alert">
          {error}
          <button className="secondary-button" onClick={() => void load()}>
            Retry run details
          </button>
        </p>
      )}
      {notice && (
        <p className="alert success" role="status">
          {notice}
        </p>
      )}
      {!run ? (
        <p role="status">Loading workflow run…</p>
      ) : (
        <>
          <header className="page-heading">
            <div>
              <div className="eyebrow">WORKFLOW RUN</div>
              <h1>{run.workflow_name}</h1>
              <p>
                {run.status}
                {run.conclusion ? ` · ${run.conclusion}` : ""} · {run.branch} · {run.commit_sha.slice(0, 8)} ·{" "}
                {run.event}
              </p>
            </div>
            <div className="actions">
              <button
                className="secondary-button"
                onClick={() => {
                  setPollRounds(0);
                  void load();
                }}
              >
                Refresh
              </button>
              {canCancelRun && cancelable && (
                <button className="secondary-button" disabled={busy} onClick={() => void action("cancel")}>
                  Cancel run
                </button>
              )}
              {canRetryRun && retryable && (
                <button className="primary-button" disabled={busy} onClick={() => void action("retry")}>
                  Retry run
                </button>
              )}
              <a className="secondary-button" href={run.web_url} target="_blank" rel="noreferrer">
                Open on GitHub ↗
              </a>
            </div>
          </header>
          <section className="panel">
            <div className="panel-heading">
              <div>
                <div className="eyebrow">PROVIDER STATUS</div>
                <h2>Run details</h2>
              </div>
              <span
                className={`status ${run.conclusion === "success" ? "status-green" : run.conclusion && run.conclusion !== "success" ? "status-red" : "status-blue"}`}
              >
                {run.status}
                {run.conclusion ? ` · ${run.conclusion}` : ""}
              </span>
            </div>
            <dl className="detail-facts">
              <div>
                <dt>Event</dt>
                <dd>{run.event}</dd>
              </div>
              <div>
                <dt>Branch</dt>
                <dd>{run.branch}</dd>
              </div>
              <div>
                <dt>Commit</dt>
                <dd className="mono">{run.commit_sha}</dd>
              </div>
              <div>
                <dt>Started</dt>
                <dd>{new Date(run.created_at).toLocaleString()}</dd>
              </div>
              <div>
                <dt>Last updated</dt>
                <dd>{new Date(run.updated_at).toLocaleString()}</dd>
              </div>
            </dl>
          </section>
          <section className="panel">
            <div className="panel-heading">
              <div>
                <div className="eyebrow">PROVIDER OUTPUT</div>
                <h2>Logs</h2>
              </div>
              <button className="secondary-button" onClick={() => void load()}>
                Refresh logs
              </button>
            </div>
            {logsError ? (
              <p className="alert error" role="alert">
                {logsError}
              </p>
            ) : logs.length ? (
              logs.map((log) => (
                <details key={log.name} open>
                  <summary>{log.name}</summary>
                  <pre className="log-output">{log.content}</pre>
                </details>
              ))
            ) : (
              <p className="empty-state">No logs are available for this run.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
