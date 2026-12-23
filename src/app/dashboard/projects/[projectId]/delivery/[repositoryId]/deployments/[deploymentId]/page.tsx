"use client";

import { buttonClassName } from "@/components/ui/button";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api/client";
import { getDeployment } from "@/lib/api/delivery";
import type { Deployment } from "@/lib/api/contracts";
import { StatusBadge, statusBadgeVariant } from "@/components/ui/status-badge";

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
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10">
      <p>
        <Link href={`/dashboard/projects/${projectId}/delivery`}>← Delivery</Link>
      </p>
      {loading ? (
        <p role="status">Loading deployment…</p>
      ) : error ? (
        <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5">
          <p role="alert">{error}</p>
          <button className={buttonClassName("secondary")} onClick={() => setAttempt((value) => value + 1)}>
            Retry
          </button>
        </section>
      ) : (
        deployment && (
          <>
            <header className="mb-6 flex items-start justify-between gap-[18px] max-[740px]:flex-wrap [&>div>h1]:mb-[7px] [&>div>h1]:text-[29px] [&>div>h1]:font-semibold [&>div>h1]:leading-[35px] [&>div>p]:m-0 [&>div>p]:max-w-[660px] [&>div>p]:text-[13px] [&>div>p]:text-ownlayer-muted">
              <div>
                <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
                  DELIVERY / DEPLOYMENT
                </div>
                <h1>{deployment.environment}</h1>
                <p>
                  {deployment.ref} · {deployment.commit_sha.slice(0, 8)}
                </p>
              </div>
              <div className="actions">
                <StatusBadge variant="resource" status={statusBadgeVariant(deployment.state)}>
                  {deployment.state}
                </StatusBadge>
                {deployment.web_url && (
                  <a
                    className={buttonClassName("secondary")}
                    href={deployment.web_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open provider ↗
                  </a>
                )}
              </div>
            </header>
            <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5">
              <div className="flex items-center justify-between gap-3 mb-[17px]">
                <div>
                  <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
                    PROVIDER DEPLOYMENT
                  </div>
                  <h2 className="m-0">Deployment details</h2>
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
