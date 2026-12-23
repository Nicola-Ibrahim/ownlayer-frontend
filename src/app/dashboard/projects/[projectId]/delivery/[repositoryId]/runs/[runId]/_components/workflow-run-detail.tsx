"use client";

import { alertClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import { actOnWorkflowRun, getWorkflowRun, getWorkflowRunLogs } from "@/lib/api/delivery";
import { getRepository } from "@/lib/api/repositories";
import { useWorkspace } from "@/providers/workspace-provider";
import type { ProjectRepository, WorkflowRun, WorkflowRunLog } from "@/lib/api/contracts";
import { hasProjectAdminAccess } from "@/lib/project-access";
import { StatusBadge, statusBadgeVariant } from "@/components/ui/status-badge";

const activeRunStates = new Set(["queued", "in_progress", "waiting", "requested", "pending"]);

export function WorkflowRunDetail({ repositoryId, runId }: { repositoryId: string; runId: string }) {
  const { project, principal } = useWorkspace();
  const projectId = project?.project_id ?? "";
  const isProjectAdmin = hasProjectAdminAccess(project, principal);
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
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10">
      <p>
        <Link href={`/dashboard/projects/${projectId}/delivery`}>← Delivery</Link>
      </p>
      {error && (
        <p className={alertClassName("error")} role="alert">
          {error}
          <button className={buttonClassName("secondary")} onClick={() => void load()}>
            Retry run details
          </button>
        </p>
      )}
      {notice && (
        <p className={alertClassName("success")} role="status">
          {notice}
        </p>
      )}
      {!run ? (
        <p role="status">Loading workflow run…</p>
      ) : (
        <>
          <header className="mb-6 flex items-start justify-between gap-[18px] max-[740px]:flex-wrap [&>div>h1]:mb-[7px] [&>div>h1]:text-[29px] [&>div>h1]:font-semibold [&>div>h1]:leading-[35px] [&>div>p]:m-0 [&>div>p]:max-w-[660px] [&>div>p]:text-[13px] [&>div>p]:text-ownlayer-muted">
            <div>
              <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
                WORKFLOW RUN
              </div>
              <h1>{run.workflow_name}</h1>
              <p>
                {run.status}
                {run.conclusion ? ` · ${run.conclusion}` : ""} · {run.branch} · {run.commit_sha.slice(0, 8)} ·{" "}
                {run.event}
              </p>
            </div>
            <div className="actions">
              <button
                className={buttonClassName("secondary")}
                onClick={() => {
                  setPollRounds(0);
                  void load();
                }}
              >
                Refresh
              </button>
              {canCancelRun && cancelable && (
                <button
                  className={buttonClassName("secondary")}
                  disabled={busy}
                  onClick={() => void action("cancel")}
                >
                  Cancel run
                </button>
              )}
              {canRetryRun && retryable && (
                <button
                  className={buttonClassName("primary")}
                  disabled={busy}
                  onClick={() => void action("retry")}
                >
                  Retry run
                </button>
              )}
              <a className={buttonClassName("secondary")} href={run.web_url} target="_blank" rel="noreferrer">
                Open on GitHub ↗
              </a>
            </div>
          </header>
          <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5">
            <div className="flex items-center justify-between gap-3 mb-[17px]">
              <div>
                <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
                  PROVIDER STATUS
                </div>
                <h2 className="m-0">Run details</h2>
              </div>
              <StatusBadge variant="resource" status={statusBadgeVariant(run.conclusion ?? run.status)}>
                {run.status}
                {run.conclusion ? ` · ${run.conclusion}` : ""}
              </StatusBadge>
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
          <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5">
            <div className="flex items-center justify-between gap-3 mb-[17px]">
              <div>
                <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
                  PROVIDER OUTPUT
                </div>
                <h2 className="m-0">Logs</h2>
              </div>
              <button className={buttonClassName("secondary")} onClick={() => void load()}>
                Refresh logs
              </button>
            </div>
            {logsError ? (
              <p className={alertClassName("error")} role="alert">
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
              <EmptyState>No logs are available for this run.</EmptyState>
            )}
          </section>
        </>
      )}
    </div>
  );
}
