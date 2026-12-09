"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, apiGeneration, ApiError, isApiGenerationCurrent, isStaleRequest, streamOperationEvents } from "@/lib/api/client";
import type { Activity } from "@/features/activity/types";
import type { AcceptedWork, Operation, Resource, ResourceOption } from "@/features/resources/types";
import type { Page } from "@/lib/api/pagination";
import { useWorkspace } from "@/features/workspace/session";
async function readSnapshot(statusUrl: string | undefined) {
    if (!statusUrl) throw new Error("Operation status URL is missing");
    const url = new URL(statusUrl, window.location.origin);
    if (url.origin !== window.location.origin || !/^\/api\/v1\/operations\/[0-9a-f-]+$/i.test(url.pathname) || url.search || url.hash) throw new Error("The operation status URL is not an allowed same-origin route");
    return api<Operation>(url.pathname.replace(/^\/api\/v1\//, ""));
}
export function useResources() {
    const { project } = useWorkspace();
    const [resources, setResources] = useState<Resource[]>([]);
    const [options, setOptions] = useState<ResourceOption[]>([]);
    const [operations, setOperations] = useState<Record<string, Operation>>({});
    const [operationIds, setOperationIds] = useState<Record<string, string>>({});
    const [eventUrls, setEventUrls] = useState<Record<string, string>>({});
    const [statusUrls, setStatusUrls] = useState<Record<string, string>>({});
    const [streamStates, setStreamStates] = useState<Record<string, string>>({});
    const [after, setAfter] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [resourceError, setResourceError] = useState("");
    const [catalogError, setCatalogError] = useState("");
    const cursors = useRef<string[]>([]);
    const mounted = useRef(false);
    const sequence = useRef(0);
    const requestController = useRef<AbortController | null>(null);
    useEffect(() => { setEventUrls({}); setStatusUrls({}); setStreamStates({}); setOperationIds({}); setOperations({}); cursors.current = []; setAfter(null); }, [project?.project_id]);
    const refresh = useCallback(async () => {
        requestController.current?.abort();
        const controller = new AbortController();
        requestController.current = controller;
        const signal = controller.signal;
        const request = ++sequence.current;
        const generation = apiGeneration();
        const current = () => mounted.current && request === sequence.current && isApiGenerationCurrent(generation);
        if (!project) {
            setResources([]);
            setOptions([]);
            setOperations({});
            setAfter(null);
            setResourceError("");
            setCatalogError("");
            cursors.current = [];
            setLoading(false);
            return;
        }
        setLoading(true);
        const projectId = project.project_id;
        const [catalogResult, activityResult, resourceResult] = await Promise.allSettled([
            api<{
                templates: ResourceOption[];
            }>(`projects/${projectId}/catalog`, { signal }),
            api<{
                items: Activity[];
            }>(`projects/${projectId}/activity?limit=25`, { signal }),
            (async () => {
                const pages: Page<Resource>[] = [];
                let cursor: string | null = null;
                const loadedPageCount = cursors.current.length + 1;
                for (let index = 0; index < loadedPageCount; index += 1) {
                    const query = new URLSearchParams({ limit: "25" });
                    if (cursor) query.set("cursor", cursor);
                    const page = await api<Page<Resource>>(`projects/${projectId}/resources?${query}`, { signal });
                    pages.push(page);
                    cursor = page.next_cursor ?? null;
                    if (!cursor) break;
                }
                return pages;
            })(),
        ]);
        if (!current())
            return;
        if (catalogResult.status === "fulfilled") {
            setOptions(catalogResult.value.templates ?? []);
            setCatalogError("");
        }
        else if (!isStaleRequest(catalogResult.reason))
            setCatalogError(catalogResult.reason instanceof Error ? catalogResult.reason.message : "Could not load resource catalog");
        if (resourceResult.status === "rejected") {
            if (!isStaleRequest(resourceResult.reason)) {
                if (resourceResult.reason instanceof ApiError && [403, 404].includes(resourceResult.reason.status)) { setResources([]); setOperations({}); }
                setResourceError(resourceResult.reason instanceof Error ? resourceResult.reason.message : "Could not load resources");
                setError(resourceResult.reason instanceof Error ? resourceResult.reason.message : "Could not load resources");
            }
            setLoading(false);
            return;
        }
        const pages = resourceResult.value;
        cursors.current = pages.slice(0, -1).map((page) => page.next_cursor).filter((value): value is string => !!value);
        setResources(pages.flatMap((page) => page.items).filter((item, index, rows) => rows.findIndex((other) => other.id === item.id) === index));
        setAfter(pages.at(-1)?.next_cursor ?? null);
        setResourceError("");
        setError("");
        const ids = new Map(Object.entries(operationIds));
        if (activityResult.status === "fulfilled") {
            for (const event of activityResult.value.items.slice(0, 10)) {
                if (event.resource_id && event.operation_id && !ids.has(event.resource_id))
                    ids.set(event.resource_id, event.operation_id);
            }
        }
        const operationsResult = await Promise.allSettled([...ids].map(async ([resourceId, id]) => [resourceId, await api<Operation>(`operations/${id}`, { signal })] as const));
        if (!current())
            return;
        setOperations(Object.fromEntries(operationsResult.filter((result): result is PromiseFulfilledResult<readonly [
            string,
            Operation
        ]> => result.status === "fulfilled").map(result => result.value)));
        setLoading(false);
    }, [project, operationIds]);
    useEffect(() => {
        mounted.current = true;
        void refresh();
        const timer = window.setInterval(() => void refresh(), 5000);
        return () => { mounted.current = false; sequence.current += 1; requestController.current?.abort(); window.clearInterval(timer); };
    }, [refresh, project]);
    const loadMore = useCallback(async () => {
        if (!project || !after)
            return;
        const cursor = after;
        const generation = apiGeneration();
        try {
            const query = new URLSearchParams({ limit: "25", cursor });
            const page = await api<Page<Resource>>(`projects/${project.project_id}/resources?${query}`);
            if (!mounted.current || !isApiGenerationCurrent(generation))
                return;
            cursors.current = [...cursors.current, cursor];
            setResources(current => [...current, ...page.items.filter(item => !current.some(existing => existing.id === item.id))]);
            setAfter(page.next_cursor ?? null);
        }
        catch (cause) {
            if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
                setError(cause instanceof Error ? cause.message : "Could not load more resources");
        }
    }, [project, after]);
    const rememberOperation = useCallback((accepted: AcceptedWork) => { if (!accepted.resource_id || !accepted.operation_id) return; setOperationIds(current => ({ ...current, [accepted.resource_id!]: accepted.operation_id! })); if (accepted.events_url) setEventUrls(current => ({ ...current, [accepted.operation_id!]: accepted.events_url! })); if (accepted.status_url) setStatusUrls(current => ({ ...current, [accepted.operation_id!]: accepted.status_url })); }, []);
    useEffect(() => {
        const controllers: AbortController[] = [];
        for (const [operationId, url] of Object.entries(eventUrls)) {
            const controller = new AbortController(); controllers.push(controller);
            let lastId: string | undefined; let failures = 0;
            const consume = async () => {
                setStreamStates((current) => ({ ...current, [operationId]: "connecting" }));
                while (!controller.signal.aborted && failures < 3) {
                    let timedOut = false;
                    try {
                        await streamOperationEvents(url, controller.signal, (event) => {
                            if (event.id) lastId = event.id;
                            if (event.type === "operation.snapshot" || event.type === "operation.terminal") {
                                try { const snapshot = JSON.parse(event.data) as Operation; if (snapshot.resource_id) setOperations((current) => ({ ...current, [snapshot.resource_id]: snapshot })); } catch { /* Reconcile through the status endpoint below. */ }
                                if (event.type === "operation.terminal") { setStreamStates((current) => ({ ...current, [operationId]: "closed" })); void readSnapshot(statusUrls[operationId]).then((snapshot) => { setOperations((current) => ({ ...current, [snapshot.resource_id]: snapshot })); void refresh(); }).catch(() => undefined); controller.abort(); }
                            }
                            if (event.type === "stream.timeout") { timedOut = true; setStreamStates((current) => ({ ...current, [operationId]: "timed out" })); }
                        }, lastId, () => setStreamStates((current) => ({ ...current, [operationId]: "connected" })));
                        if (!controller.signal.aborted) {
                            const snapshot = await readSnapshot(statusUrls[operationId]);
                            setOperations((current) => ({ ...current, [snapshot.resource_id]: snapshot }));
                            if (["succeeded", "failed", "cancelled"].includes(snapshot.status)) { setStreamStates((current) => ({ ...current, [operationId]: "closed" })); controller.abort(); return; }
                            if (timedOut) { setStreamStates((current) => ({ ...current, [operationId]: "reconnecting" })); await new Promise((resolve) => window.setTimeout(resolve, 1000)); }
                            else { failures += 1; setStreamStates((current) => ({ ...current, [operationId]: failures < 3 ? "reconnecting" : "unavailable" })); await new Promise((resolve) => window.setTimeout(resolve, Math.min(1000 * 2 ** failures, 8000))); }
                        }
                    } catch (cause) {
                        if (controller.signal.aborted || isStaleRequest(cause)) return;
                        try { const snapshot = await readSnapshot(statusUrls[operationId]); setOperations((current) => ({ ...current, [snapshot.resource_id]: snapshot })); if (["succeeded", "failed", "cancelled"].includes(snapshot.status)) { setStreamStates((current) => ({ ...current, [operationId]: "closed" })); return; } } catch { /* Continue with bounded stream retry. */ }
                        failures += 1;
                        setStreamStates((current) => ({ ...current, [operationId]: failures < 3 ? "reconnecting" : "unavailable" }));
                        await new Promise((resolve) => window.setTimeout(resolve, Math.min(1000 * 2 ** failures, 8000)));
                    }
                }
            };
            void consume();
        }
        return () => controllers.forEach((controller) => controller.abort());
    }, [eventUrls, refresh, statusUrls]);
    const retryStream = useCallback((operationId: string) => setEventUrls((current) => ({ ...current })), []);
    return { resources, options, operations, streamStates, error, resourceError, catalogError, after, loading, refresh, loadMore, rememberOperation, retryStream };
}
