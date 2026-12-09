"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, apiGeneration, ApiError, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import type { Resource } from "@/features/resources/types";
import { useWorkspace } from "@/features/workspace/session";
import { useResources } from "@/features/resources/use-resources";
import Link from "next/link";
export function ResourceDetail({ id }: {
    id: string;
}) {
    const { project } = useWorkspace();
    const { operations, streamStates, retryStream, loading: operationsLoading } = useResources();
    const [data, setData] = useState<Resource | null>(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [attempt, setAttempt] = useState(0);
    const sequence = useRef(0);
    const load = useCallback(async (signal: AbortSignal) => {
        const currentRequest = ++sequence.current;
        const generation = apiGeneration();
        const current = () => !signal.aborted && sequence.current === currentRequest && isApiGenerationCurrent(generation);
        setData(null);
        setError("");
        setLoading(true);
        try {
            const result = await api<Resource>(`resources/${encodeURIComponent(id)}`, { signal });
            if (current())
                setData(result);
        }
        catch (cause) {
            if (current() && !isStaleRequest(cause))
                setError(cause instanceof ApiError && cause.status === 403 ? "Your account cannot access this resource in the current project." : cause instanceof ApiError && cause.status === 404 ? "This resource was not found in the current project." : cause instanceof Error ? cause.message : "Resource unavailable");
        }
        finally {
            if (current())
                setLoading(false);
        }
    }, [id, project?.project_id]);
    useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => { controller.abort(); sequence.current += 1; }; }, [load, attempt]);
    const facts = data ? [
        ["Resource ID", data.id], ["Owner ID", data.owner_id], ["Project", data.project_id],
        ["Environment ID", data.environment_id ?? "Not assigned"], ["Template", data.template_id],
        ["Target", data.target_id], ["Size", data.size_id], ["Desired state", data.desired_state],
        ["Revision", String(data.revision)], ["Created", new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.created_at))],
        ["Expires", new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.expires_at))],
        ...(data.failure_code ? [["Failure code", data.failure_code]] : []),
    ] : [];
    const operation = data ? operations[data.id] : undefined;
    const streamState = operation ? streamStates[operation.id] ?? "not connected" : "not returned";
    return <div className="content-wrap detail-content"><p><Link href={`/dashboard/projects/${project?.project_id}/resources`}>← Project resources</Link></p><header className="page-heading"><div><div className="eyebrow">PROJECT WORKSPACE / RESOURCE</div><h1>{data?.display_name ?? "Resource details"}</h1><p>Lifecycle state and configuration for this project resource.</p></div>{data && <div className="actions"><span className={`status status-${data.status}`}>{data.status.replaceAll("_", " ")}</span><Link className="primary-button" href={`/dashboard/projects/${project?.project_id}/resources`}>Open lifecycle controls</Link></div>}</header>
    {loading ? <p role="status">Loading resource…</p> : error ? <section className="panel"><p role="alert">{error}</p><button className="secondary-button" onClick={() => setAttempt(value => value + 1)}>Retry</button></section> : data && <div className="grid cols2 resource-detail-grid">
      <section className="panel"><div className="panel-heading"><div><div className="eyebrow">RESOURCE CONFIGURATION</div><h2>Resource information</h2></div></div><dl className="detail-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>
      <section className="panel"><div className="panel-heading"><div><div className="eyebrow">LIFECYCLE</div><h2>Operation progress</h2></div><span className={`status status-${operation?.status ?? data.status}`}>{operation?.status ?? data.status}</span></div>
        {operation ? <><dl className="detail-facts"><div><dt>Action</dt><dd>{operation.action}</dd></div><div><dt>Latest status</dt><dd>{operation.status}</dd></div><div><dt>Attempt</dt><dd>{operation.attempts}</dd></div><div><dt>Stream connection</dt><dd>{streamState}</dd></div>{operation.error_code && <div><dt>Error code</dt><dd>{operation.error_code}</dd></div>}</dl>{["unavailable", "timed out"].includes(streamState) && <button className="secondary-button" onClick={() => retryStream(operation.id)}>Retry status stream</button>}</> : <p className="identity-muted">{operationsLoading ? "Loading the latest operation status…" : "No operation snapshot is currently available for this resource."}</p>}
        {data.failure_code && <p className="failure-line" role="status">Resource needs attention · {data.failure_code}</p>}
      </section>
      <section className="panel resource-connection-panel"><div className="panel-heading"><div><div className="eyebrow">SECURE CONNECTION</div><h2>Connections</h2></div></div><p>Connection credentials are fetched only after an explicit request and are shown temporarily.</p><Link className="secondary-button" href={`/dashboard/projects/${project?.project_id}/resources`}>Open resource actions</Link></section>
    </div>}
  </div>;
}
