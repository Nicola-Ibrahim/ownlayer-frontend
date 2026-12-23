"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import type { ConnectionDetails } from "@/lib/api/contracts";
import { getResourceConnection } from "@/lib/api/resources";

type ConnectionEntry = { resourceId: string; details: ConnectionDetails; scopeKey: string };

export function useResourceConnection(projectId: string, scopeKey: string) {
  const [entry, setEntry] = useState<ConnectionEntry | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const sequence = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const connection = entry?.scopeKey === scopeKey ? entry : null;

  const close = useCallback(() => {
    sequence.current += 1;
    controller.current?.abort();
    controller.current = null;
    setEntry(null);
    setError("");
  }, []);

  const reveal = useCallback(
    async (resourceId: string) => {
      controller.current?.abort();
      const request = ++sequence.current;
      const requestController = new AbortController();
      controller.current = requestController;
      const generation = apiGeneration();
      setLoading(true);
      setError("");
      setEntry(null);
      try {
        const details = await getResourceConnection(projectId, resourceId, requestController.signal);
        if (
          !requestController.signal.aborted &&
          request === sequence.current &&
          isApiGenerationCurrent(generation)
        )
          setEntry({ resourceId, details, scopeKey });
      } catch (cause) {
        if (
          !requestController.signal.aborted &&
          request === sequence.current &&
          isApiGenerationCurrent(generation) &&
          !isStaleRequest(cause)
        )
          setError(cause instanceof Error ? cause.message : "Connection details could not be retrieved");
      } finally {
        if (
          !requestController.signal.aborted &&
          request === sequence.current &&
          isApiGenerationCurrent(generation)
        )
          setLoading(false);
      }
    },
    [projectId, scopeKey],
  );

  useEffect(() => {
    sequence.current += 1;
    controller.current?.abort();
    controller.current = null;
    let active = true;
    queueMicrotask(() => {
      if (active) {
        setEntry(null);
        setError("");
        setLoading(false);
      }
    });
    return () => {
      active = false;
      sequence.current += 1;
      controller.current?.abort();
      controller.current = null;
    };
  }, [scopeKey]);

  return { connection, loading, error, reveal, close };
}
