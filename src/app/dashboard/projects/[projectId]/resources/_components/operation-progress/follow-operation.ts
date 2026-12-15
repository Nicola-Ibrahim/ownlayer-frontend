import { getOperation } from "@/lib/api/operations";
import { streamOperationEvents } from "@/lib/api/events";
import type { Operation } from "@/lib/api/contracts";
import { isStaleRequest } from "@/lib/api/client";

const terminalStatuses = new Set(["succeeded", "failed", "cancelled"]);

type ProgressState = "connecting" | "connected" | "reconnecting" | "timed out" | "unavailable" | "closed";
type FollowOptions = {
  operationId: string;
  statusUrl: string;
  eventsUrl?: string;
  signal: AbortSignal;
  onOperation: (operation: Operation) => void;
  onState: (state: ProgressState) => void;
  onTerminal: (operation: Operation) => void;
};

function validateOperationUrl(value: string, operationId: string, suffix: "" | "/events") {
  const url = new URL(value, window.location.origin);
  if (
    url.origin !== window.location.origin ||
    url.pathname !== `/api/v1/operations/${encodeURIComponent(operationId)}${suffix}` ||
    url.search ||
    url.hash
  )
    throw new Error("Operation URL is not an allowed same-origin route");
  return url.pathname;
}

export async function followOperation({
  operationId,
  statusUrl,
  eventsUrl,
  signal,
  onOperation,
  onState,
  onTerminal,
}: FollowOptions) {
  if (!/^[0-9a-f-]{36}$/i.test(operationId)) throw new Error("Operation identifier is invalid");
  validateOperationUrl(statusUrl, operationId, "");
  const safeEvents = eventsUrl ? validateOperationUrl(eventsUrl, operationId, "/events") : null;

  if (!safeEvents) {
    let failures = 0;
    while (!signal.aborted) {
      onState(failures ? "reconnecting" : "connecting");
      try {
        const operation = await getOperation(operationId, signal);
        if (signal.aborted || operation.id !== operationId) return;
        failures = 0;
        onOperation(operation);
        if (terminalStatuses.has(operation.status)) {
          onState("closed");
          onTerminal(operation);
          return;
        }
        onState("connected");
        await waitForNextPoll(signal, 2500);
      } catch (error) {
        if (signal.aborted || isStaleRequest(error)) return;
        failures += 1;
        onState(failures < 3 ? "reconnecting" : "unavailable");
        await waitForNextPoll(signal, Math.min(1000 * 2 ** failures, 8000));
      }
    }
    return;
  }

  let lastEventId: string | undefined;
  let failures = 0;
  let eventSequence = 0;
  const applySnapshot = (operation: Operation, startedAt: number) => {
    if (signal.aborted || operation.id !== operationId || eventSequence !== startedAt) return false;
    onOperation(operation);
    if (terminalStatuses.has(operation.status)) {
      onState("closed");
      onTerminal(operation);
      return true;
    }
    return false;
  };

  while (!signal.aborted && failures < 3) {
    onState(failures ? "reconnecting" : "connecting");
    let timedOut = false;
    let terminalEvent: Operation | null = null;
    try {
      await streamOperationEvents(
        safeEvents,
        signal,
        (event) => {
          if (event.id) lastEventId = event.id;
          if (event.type === "stream.timeout") {
            timedOut = true;
            onState("timed out");
            return;
          }
          if (event.type !== "operation.snapshot" && event.type !== "operation.terminal") return;
          eventSequence += 1;
          try {
            const operation = JSON.parse(event.data) as Operation;
            if (operation.id === operationId) {
              onOperation(operation);
              if (event.type === "operation.terminal" || terminalStatuses.has(operation.status)) {
                terminalEvent = operation;
              }
            }
          } catch {
            /* The next status snapshot reconciles malformed stream payloads. */
          }
        },
        lastEventId,
        () => onState("connected"),
      );
      if (signal.aborted) return;
      if (terminalEvent) {
        onOperation(terminalEvent);
        onState("closed");
        onTerminal(terminalEvent);
        return;
      }
      const startedAt = eventSequence;
      if (applySnapshot(await getOperation(operationId, signal), startedAt)) return;
      if (timedOut) onState("timed out");
      failures += 1;
      if (failures < 3)
        await new Promise((resolve) =>
          window.setTimeout(resolve, timedOut ? 1000 : Math.min(1000 * 2 ** failures, 8000)),
        );
    } catch (error) {
      if (signal.aborted || isStaleRequest(error)) return;
      const startedAt = eventSequence;
      try {
        if (applySnapshot(await getOperation(operationId, signal), startedAt)) return;
      } catch (snapshotError) {
        if (signal.aborted || isStaleRequest(snapshotError)) return;
      }
      failures += 1;
      onState(failures < 3 ? "reconnecting" : "unavailable");
      await new Promise((resolve) => window.setTimeout(resolve, Math.min(1000 * 2 ** failures, 8000)));
    }
  }
  if (!signal.aborted) onState("unavailable");
}

function waitForNextPoll(signal: AbortSignal, delay: number) {
  return new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();
    const finish = () => {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const timer = window.setTimeout(finish, delay);
    signal.addEventListener("abort", finish, { once: true });
  });
}
