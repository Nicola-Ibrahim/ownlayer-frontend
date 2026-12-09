"use client";
import { useActivity } from "./use-activity";
import { useWorkspace } from "@/features/workspace/session";
import { useMemo, useState } from "react";
export function ActivityPage() {
    const { items, error, loading, visible, setVisible, refresh, loadMore, hasMore, loadingMore } = useActivity();
    const { project } = useWorkspace();
    const [query, setQuery] = useState("");
    const filtered = useMemo(() => items.filter((item) => `${item.action} ${item.resource_id} ${item.actor_id ?? ""} ${item.operation_id}`.toLowerCase().includes(query.toLowerCase())), [items, query]);
    return <div className="content-wrap"><header className="page-heading"><div><div className="eyebrow">PROJECT WORKSPACE / RESOURCE OPERATIONS</div><h1>Resource activity</h1><p>Project-scoped operation history. This is not a global audit log.</p></div><button className="secondary-button" onClick={() => void refresh()}>Refresh</button></header>
    <div className="toolbar"><input className="search" type="search" aria-label="Search activity" placeholder="Search activity…" value={query} onChange={(event) => setQuery(event.target.value)} /><small>{items.length} loaded events</small></div>
    <section className="panel activity-panel"><div className="panel-heading"><div><div className="eyebrow">PROJECT ACTIVITY</div><h2>Operation history</h2></div></div>
    {loading ? <p role="status">Loading activity…</p> : error ? <p role="alert">{error} <button onClick={() => void refresh()}>Retry</button></p> : filtered.length ? <><div className="table-scroll"><table><thead><tr><th>Action</th><th>Resource</th><th>Actor ID</th><th>Operation</th><th>Time</th></tr></thead><tbody>{filtered.slice(0, visible).map(item => <tr key={item.id}><td>{item.action.replaceAll("_", " ")}</td><td className="mono">{item.resource_id}</td><td className="mono">{item.actor_id ?? "System"}</td><td className="mono">{item.operation_id}</td><td>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.created_at))}</td></tr>)}</tbody></table></div>{!query && (visible < items.length || hasMore) && <button className="secondary-button" disabled={loadingMore} onClick={() => { if (visible < items.length) setVisible(value => value + 10); else void loadMore(); }}>{loadingMore ? "Loading…" : "Load more activity"}</button>}</> : <p className="empty-state">{query ? "No activity matches your search." : "No activity is available."}</p>}
  </section></div>;
}
