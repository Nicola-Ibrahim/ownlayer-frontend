"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, apiGeneration, ApiError, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import type { Activity } from "@/features/activity/types";
import { useWorkspace } from "@/features/workspace/session";
export function useActivity() {
    const { project } = useWorkspace();
    const [items, setItems] = useState<Activity[]>([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [visible, setVisible] = useState(10);
    const [cursor, setCursor] = useState<string | null>(null);
    const [loadingMore, setLoadingMore] = useState(false);
    const cursors = useRef<string[]>([]);
    const sequence = useRef(0);
    const requestController = useRef<AbortController | null>(null);
    const mounted = useRef(false);
    const refresh = useCallback(async () => {
        requestController.current?.abort();
        const controller = new AbortController();
        requestController.current = controller;
        const signal = controller.signal;
        const currentSequence = ++sequence.current;
        const generation = apiGeneration();
        const current = () => mounted.current && sequence.current === currentSequence && isApiGenerationCurrent(generation);
        if (!project) {
            setItems([]);
            setError("");
            setLoading(false);
            setVisible(10);
            setCursor(null);
            cursors.current = [];
            return;
        }
        setLoading(true);
        try {
            const pages: { items: Activity[]; next_cursor: string | null }[] = [];
            let next: string | null = null;
            const loadedPageCount = cursors.current.length + 1;
            for (let index = 0; index < loadedPageCount; index += 1) {
                const query = new URLSearchParams({ limit: "25" });
                if (next) query.set("cursor", next);
                const page = await api<{
                items: Activity[];
                next_cursor: string | null;
                }>(`projects/${project.project_id}/activity?${query}`, { signal });
                pages.push(page);
                next = page.next_cursor;
                if (!next) break;
            }
            if (current()) {
                cursors.current = pages.slice(0, -1).map((page) => page.next_cursor).filter((value): value is string => !!value);
                setItems(pages.flatMap((page) => page.items).filter((item, index, rows) => rows.findIndex((other) => other.id === item.id) === index));
                setCursor(pages.at(-1)?.next_cursor ?? null);
                setError("");
            }
        }
        catch (cause) {
            if (current() && !isStaleRequest(cause)) {
                if (cause instanceof ApiError && [403, 404].includes(cause.status)) setItems([]);
                setError(cause instanceof Error ? cause.message : "Activity unavailable");
            }
        }
        finally {
            if (current())
                setLoading(false);
        }
    }, [project]);
    useEffect(() => {
        mounted.current = true;
        void refresh();
        if (!project)
            return () => { mounted.current = false; sequence.current += 1; requestController.current?.abort(); };
        const timer = window.setInterval(() => void refresh(), 5000);
        return () => { mounted.current = false; sequence.current += 1; requestController.current?.abort(); window.clearInterval(timer); };
    }, [refresh, project]);
    const loadMore = useCallback(async () => {
        if (!project || !cursor || loadingMore) return;
        setLoadingMore(true);
        const generation = apiGeneration();
        try { const query = new URLSearchParams({ limit: "25", cursor }); const page = await api<{ items: Activity[]; next_cursor: string | null }>(`projects/${project.project_id}/activity?${query}`); if (isApiGenerationCurrent(generation)) { cursors.current = [...cursors.current, cursor]; setItems((current) => [...current, ...page.items.filter((item) => !current.some((existing) => existing.id === item.id))]); setCursor(page.next_cursor); } }
        catch (cause) { if (!isStaleRequest(cause) && isApiGenerationCurrent(generation)) setError(cause instanceof Error ? cause.message : "Unable to load more activity"); }
        finally { if (isApiGenerationCurrent(generation)) setLoadingMore(false); }
    }, [project, cursor, loadingMore]);
    return { items, error, loading, visible, setVisible, refresh, loadMore, hasMore: !!cursor, loadingMore };
}
