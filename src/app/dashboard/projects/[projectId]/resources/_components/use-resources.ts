"use client";
import { followOperation } from "./operation-progress/follow-operation";
import { getOperation } from "@/lib/api/operations";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiGeneration, ApiError, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import type { AcceptedResourceOperation, Operation, Resource, ResourceOption } from "@/lib/api/contracts";
import { getResource, getResourceCatalog, listResources } from "@/lib/api/resources";
import { useWorkspace } from "@/providers/workspace-provider";
export function useResources() {
  const { project } = useWorkspace();
  const projectId = project?.project_id ?? "";
  const [resources, setResources] = useState<Resource[]>([]);
  const [options, setOptions] = useState<ResourceOption[]>([]);
  const [operations, setOperations] = useState<Record<string, Operation>>({});
  const [operationIds, setOperationIds] = useState<Record<string, string>>({});
  const [eventUrls, setEventUrls] = useState<Record<string, string>>({});
  const [statusUrls, setStatusUrls] = useState<Record<string, string>>({});
  const [eventProjects, setEventProjects] = useState<Record<string, string>>({});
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
  const streamControllers = useRef(new Map<string, AbortController>());
  useEffect(() => {
    for (const controller of streamControllers.current.values()) controller.abort();
    streamControllers.current.clear();
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setEventUrls({});
      setStatusUrls({});
      setEventProjects({});
      setStreamStates({});
      setOperationIds({});
      setOperations({});
      cursors.current = [];
      setAfter(null);
    });
    return () => {
      active = false;
    };
  }, [project?.project_id]);
  const refresh = useCallback(async () => {
    requestController.current?.abort();
    const controller = new AbortController();
    requestController.current = controller;
    const signal = controller.signal;
    const request = ++sequence.current;
    const generation = apiGeneration();
    const current = () =>
      mounted.current && request === sequence.current && isApiGenerationCurrent(generation);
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
    const [catalogResult, resourceResult] = await Promise.allSettled([
      getResourceCatalog(projectId, signal),
      (async () => {
        const pages = [];
        let cursor: string | null = null;
        const loadedPageCount = cursors.current.length + 1;
        for (let index = 0; index < loadedPageCount; index += 1) {
          const page = await listResources(projectId, cursor, signal);
          pages.push(page);
          cursor = page.next_cursor ?? null;
          if (!cursor) break;
        }
        return pages;
      })(),
    ]);
    if (!current()) return;
    if (catalogResult.status === "fulfilled") {
      setOptions(catalogResult.value.templates ?? []);
      setCatalogError("");
    } else if (!isStaleRequest(catalogResult.reason))
      setCatalogError(
        catalogResult.reason instanceof Error
          ? catalogResult.reason.message
          : "Could not load resource catalog",
      );
    if (resourceResult.status === "rejected") {
      if (!isStaleRequest(resourceResult.reason)) {
        if (resourceResult.reason instanceof ApiError && [403, 404].includes(resourceResult.reason.status)) {
          setResources([]);
          setOperations({});
        }
        setResourceError(
          resourceResult.reason instanceof Error ? resourceResult.reason.message : "Could not load resources",
        );
        setError(
          resourceResult.reason instanceof Error ? resourceResult.reason.message : "Could not load resources",
        );
      }
      setLoading(false);
      return;
    }
    const pages = resourceResult.value;
    cursors.current = pages
      .slice(0, -1)
      .map((page) => page.next_cursor)
      .filter((value): value is string => !!value);
    setResources(
      pages
        .flatMap((page) => page.items)
        .filter((item, index, rows) => rows.findIndex((other) => other.id === item.id) === index),
    );
    setAfter(pages.at(-1)?.next_cursor ?? null);
    setResourceError("");
    setError("");
    const operationsResult = await Promise.allSettled(
      Object.entries(operationIds).map(
        async ([resourceId, id]) => [resourceId, await getOperation(projectId, id, signal)] as const,
      ),
    );
    if (!current()) return;
    setOperations(
      Object.fromEntries(
        operationsResult
          .filter(
            (result): result is PromiseFulfilledResult<readonly [string, Operation]> =>
              result.status === "fulfilled",
          )
          .map((result) => result.value),
      ),
    );
    setLoading(false);
  }, [project, operationIds]);
  useEffect(() => {
    mounted.current = true;
    queueMicrotask(() => {
      if (mounted.current) void refresh();
    });
    return () => {
      mounted.current = false;
      sequence.current += 1;
      requestController.current?.abort();
    };
  }, [refresh, project]);
  const loadMore = useCallback(async () => {
    if (!project || !after) return;
    const cursor = after;
    const generation = apiGeneration();
    try {
      const page = await listResources(project.project_id, cursor);
      if (!mounted.current || !isApiGenerationCurrent(generation)) return;
      cursors.current = [...cursors.current, cursor];
      setResources((current) => [
        ...current,
        ...page.items.filter((item) => !current.some((existing) => existing.id === item.id)),
      ]);
      setAfter(page.next_cursor ?? null);
    } catch (cause) {
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setError(cause instanceof Error ? cause.message : "Could not load more resources");
    }
  }, [project, after]);
  const updateResource = useCallback((resource: Resource) => {
    setResources((current) => current.map((item) => (item.id === resource.id ? resource : item)));
  }, []);
  const rememberOperation = useCallback(
    (accepted: AcceptedResourceOperation) => {
      if (!accepted.resource_id || !accepted.operation_id || !/^[0-9a-f-]{36}$/i.test(accepted.operation_id))
        return;
      setOperationIds((current) => ({ ...current, [accepted.resource_id!]: accepted.operation_id! }));
      setEventUrls((current) => ({ ...current, [accepted.operation_id!]: accepted.events_url ?? "" }));
      setEventProjects((current) => ({ ...current, [accepted.operation_id!]: project?.project_id ?? "" }));
      if (accepted.status_url)
        setStatusUrls((current) => ({ ...current, [accepted.operation_id!]: accepted.status_url }));
    },
    [project?.project_id],
  );
  useEffect(() => {
    if (!project?.project_id) return;
    for (const [operationId, eventsUrl] of Object.entries(eventUrls)) {
      if (streamControllers.current.has(operationId) || eventProjects[operationId] !== project.project_id)
        continue;
      const statusUrl = statusUrls[operationId];
      if (!statusUrl) continue;
      const controller = new AbortController();
      streamControllers.current.set(operationId, controller);
      void followOperation({
        projectId,
        operationId,
        statusUrl,
        eventsUrl: eventsUrl || undefined,
        signal: controller.signal,
        onOperation: (operation) =>
          setOperations((current) => ({ ...current, [operation.resource_id]: operation })),
        onState: (state) => setStreamStates((current) => ({ ...current, [operationId]: state })),
        onTerminal: async (operation) => {
          const generation = apiGeneration();
          try {
            const resource = await getResource(projectId, operation.resource_id, controller.signal);
            if (!controller.signal.aborted && isApiGenerationCurrent(generation))
              setResources((current) => current.map((item) => (item.id === resource.id ? resource : item)));
          } catch {
            /* The resource can be deleted by terminal cleanup; retain the final operation snapshot. */
          }
        },
      }).finally(() => {
        if (streamControllers.current.get(operationId) === controller)
          streamControllers.current.delete(operationId);
      });
    }
  }, [eventUrls, eventProjects, statusUrls, projectId, project?.project_id]);
  useEffect(
    () => () => {
      for (const controller of streamControllers.current.values()) controller.abort();
      streamControllers.current.clear();
    },
    [],
  );
  const retryStream = useCallback((operationId: string) => {
    streamControllers.current.get(operationId)?.abort();
    streamControllers.current.delete(operationId);
    setStreamStates((current) => ({ ...current, [operationId]: "reconnecting" }));
    setEventUrls((current) => ({ ...current }));
  }, []);
  return {
    resources,
    options,
    operations,
    streamStates,
    error,
    resourceError,
    catalogError,
    after,
    loading,
    refresh,
    loadMore,
    updateResource,
    rememberOperation,
    retryStream,
  };
}
