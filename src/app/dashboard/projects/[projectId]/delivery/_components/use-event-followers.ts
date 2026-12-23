import { useEffect, useRef } from "react";
import type { OperationEvent } from "@/lib/api/events";
import { followEventStream } from "@/lib/api/events";

export type EventFollower<T> = {
  key: string;
  connect: (
    signal: AbortSignal,
    onEvent: (event: OperationEvent) => void,
    lastEventId?: string,
    onOpen?: () => void,
  ) => Promise<void>;
  reconcile: (signal: AbortSignal) => Promise<T | null>;
  parseSnapshot: (event: OperationEvent) => T | null;
  applySnapshot: (snapshot: T) => void;
  isTerminal: (snapshot: T) => boolean;
};

/** Keeps one cancellable SSE follower per active build or deployment. */
export function useEventFollowers<T>(followers: readonly EventFollower<T>[], enabled: boolean) {
  const controllers = useRef(new Map<string, AbortController>());

  useEffect(() => {
    const activeKeys = new Set(enabled ? followers.map((follower) => follower.key) : []);
    for (const [key, controller] of controllers.current) {
      if (!activeKeys.has(key)) {
        controller.abort();
        controllers.current.delete(key);
      }
    }

    if (!enabled) return;
    for (const follower of followers) {
      if (controllers.current.has(follower.key)) continue;
      const controller = new AbortController();
      controllers.current.set(follower.key, controller);
      void followEventStream<T>({
        signal: controller.signal,
        connect: (onEvent, lastEventId, onOpen) =>
          follower.connect(controller.signal, onEvent, lastEventId, onOpen),
        reconcile: follower.reconcile,
        parseSnapshot: follower.parseSnapshot,
        applySnapshot: follower.applySnapshot,
        isTerminal: follower.isTerminal,
      }).finally(() => {
        if (controllers.current.get(follower.key) === controller) {
          controllers.current.delete(follower.key);
        }
      });
    }
  }, [enabled, followers]);

  useEffect(
    () => () => {
      for (const controller of controllers.current.values()) controller.abort();
      controllers.current.clear();
    },
    [],
  );
}
