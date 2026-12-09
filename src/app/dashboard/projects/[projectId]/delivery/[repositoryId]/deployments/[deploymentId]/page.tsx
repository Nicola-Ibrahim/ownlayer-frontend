"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api/client";
import { getDeployment } from "@/lib/api/delivery";
import type { Deployment } from "@/lib/api/contracts";

export default function DeploymentDetailPage() {
  const { projectId, repositoryId, deploymentId } = useParams<{
    projectId: string;
    repositoryId: string;
    deploymentId: string;
  }>();
  const [deployment, setDeployment] = useState<Deployment | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError("");
      setDeployment(null);
      try {
        const value = await getDeployment(projectId, repositoryId, deploymentId, signal);
        if (!signal.aborted) setDeployment(value);
      } catch (cause) {
        if (signal.aborted) return;
        if (cause instanceof ApiError && cause.status === 404)
          setError("This deployment was not found or is not available in the selected project.");
        else setError(cause instanceof Error ? cause.message : "Unable to load deployment details.");
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [projectId, repositoryId, deploymentId],
  );
  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [load, attempt]);

  return (
    <div className="content-wrap">
      <p>
        <Link href={`/dashboard/projects/${projectId}/delivery`}>← Delivery</Link>
      </p>
      {loading ? (
        <p role="status">Loading deployment…</p>
      ) : error ? (
        <section className="panel">
          <p role="alert">{error}</p>
          <button className="secondary-button" onClick={() => setAttempt((value) => value + 1)}>
            Retry
          </button>
        </section>
      ) : (
        deployment && (
          <>
            <header className="page-heading">
              <div>
                <div className="eyebrow">DELIVERY / DEPLOYMENT</div>
                <h1>{deployment.environment}</h1>
                <p>
                  {deployment.ref} · {deployment.commit_sha.slice(0, 8)}
                </p>
              </div>
              <div className="actions">
                <span
                  className={`status ${deployment.state.toLowerCase() === "success" ? "status-green" : deployment.state.toLowerCase() === "failure" ? "status-red" : "status-blue"}`}
                >
                  {deployment.state}
                </span>
                {deployment.web_url && (
                  <a className="secondary-button" href={deployment.web_url} target="_blank" rel="noreferrer">
                    Open provider ↗
                  </a>
                )}
              </div>
            </header>
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <div className="eyebrow">PROVIDER DEPLOYMENT</div>
                  <h2>Deployment details</h2>
                </div>
              </div>
              <dl className="detail-facts">
                <div>
                  <dt>Deployment ID</dt>
                  <dd className="mono">{deployment.id}</dd>
                </div>
                <div>
                  <dt>Environment</dt>
                  <dd>{deployment.environment}</dd>
                </div>
                <div>
                  <dt>State</dt>
                  <dd>{deployment.state}</dd>
                </div>
                <div>
                  <dt>Reference</dt>
                  <dd className="mono">{deployment.ref}</dd>
                </div>
                <div>
                  <dt>Commit</dt>
                  <dd className="mono">{deployment.commit_sha}</dd>
                </div>
                <div>
                  <dt>Created</dt>
                  <dd>{new Date(deployment.created_at).toLocaleString()}</dd>
                </div>
                <div>
                  <dt>Updated</dt>
                  <dd>{new Date(deployment.updated_at).toLocaleString()}</dd>
                </div>
              </dl>
            </section>
          </>
        )
      )}
    </div>
  );
}
