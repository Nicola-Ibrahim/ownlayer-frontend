"use client";

import { useEffect, useState } from "react";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import { getOperation } from "@/lib/api/operations";
import { getResource } from "@/lib/api/resources";
import type { Operation, Resource } from "@/lib/api/contracts";
import { isSampleWorkspaceEnabled } from "@/lib/sample/session";
import { getSampleOperationId } from "@/lib/sample/api";
import { followOperation } from "./operation-progress/follow-operation";

const terminal = new Set(["succeeded", "failed", "cancelled"]);

type OperationLinks = { id: string; status: string; events: string | null };

export function useResourceOperation({
  resourceId,
  projectId,
  currentResourceId,
  onResourceUpdate,
}: {
  resourceId: string;
  projectId: string;
  currentResourceId: string;
  onResourceUpdate: (resource: Resource) => void;
}) {
  const [operation, setOperation] = useState<Operation | null>(null);
  const [operationError, setOperationError] = useState("");
  const [operationUrls, setOperationUrls] = useState<OperationLinks | null>(null);
  const [streamState, setStreamState] = useState("not connected");
  const [operationLoading, setOperationLoading] = useState(true);
  const [operationRefresh, setOperationRefresh] = useState(0);
  const [streamRetry, setStreamRetry] = useState(0);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setOperation(null);
      setOperationUrls(null);
      setOperationError("");
      setStreamState("not connected");
      setOperationLoading(true);
    });
    return () => {
      active = false;
    };
  }, [projectId, resourceId]);

  useEffect(() => {
    if (!operationUrls) {
      queueMicrotask(() => setOperationLoading(false));
      return;
    }
    const controller = new AbortController();
    const generation = apiGeneration();
    void getOperation(projectId, operationUrls.id, controller.signal)
      .then((snapshot) => {
        if (!controller.signal.aborted && isApiGenerationCurrent(generation)) {
          setOperation(snapshot);
          setOperationError("");
          setOperationLoading(false);
          if (terminal.has(snapshot.status)) {
            void getResource(projectId, resourceId, controller.signal)
              .then((resource) => {
                if (!controller.signal.aborted && isApiGenerationCurrent(generation))
                  onResourceUpdate(resource);
              })
              .catch(() => undefined);
          }
        }
      })
      .catch((cause) => {
        if (!controller.signal.aborted && !isStaleRequest(cause) && isApiGenerationCurrent(generation)) {
          setOperationError(cause instanceof Error ? cause.message : "Operation status unavailable");
          setOperationLoading(false);
        }
      });
    return () => controller.abort();
  }, [operationUrls, operationRefresh, projectId, resourceId, onResourceUpdate]);

  useEffect(() => {
    const operationId = operation?.id;
    const operationStatus = operation?.status;
    if (!operationId || !operationUrls || terminal.has(operationStatus ?? "")) return;
    const controller = new AbortController();
    void followOperation({
      projectId,
      operationId,
      statusUrl: operationUrls.status,
      eventsUrl: operationUrls.events ?? undefined,
      signal: controller.signal,
      onOperation: (snapshot) => {
        setOperation(snapshot);
        setOperationError("");
      },
      onState: (state) => setStreamState(state),
      onTerminal: async () => {
        const generation = apiGeneration();
        try {
          const resource = await getResource(projectId, resourceId, controller.signal);
          if (!controller.signal.aborted && isApiGenerationCurrent(generation)) onResourceUpdate(resource);
        } catch {
          /* A completed deletion may make the resource route return 404. */
        }
      },
    }).catch((cause) => {
      if (!controller.signal.aborted && !isStaleRequest(cause))
        setOperationError(cause instanceof Error ? cause.message : "Operation stream unavailable");
    });
    return () => controller.abort();
  }, [operation?.id, operation?.status, operationUrls, projectId, resourceId, streamRetry, onResourceUpdate]);

  useEffect(() => {
    if (!currentResourceId || !isSampleWorkspaceEnabled()) return;
    let active = true;
    const operationId = getSampleOperationId(resourceId);
    if (!operationId) return;
    queueMicrotask(() => {
      if (active)
        setOperationUrls({
          id: operationId,
          status: `/api/v1/projects/${encodeURIComponent(projectId)}/resource-operations/${operationId}`,
          events: null,
        });
    });
    return () => {
      active = false;
    };
  }, [currentResourceId, projectId, resourceId]);

  return {
    operation,
    setOperation,
    operationError,
    setOperationError,
    operationUrls,
    setOperationUrls,
    streamState,
    operationLoading,
    setOperationLoading,
    refreshOperation: () => setOperationRefresh((value) => value + 1),
    retryStream: () => setStreamRetry((value) => value + 1),
  };
}
