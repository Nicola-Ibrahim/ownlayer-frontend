import { getOperation } from "@/lib/api/operations";
import { followEventStream, streamOperationEvents } from "@/lib/api/events";
import type { Operation } from "@/lib/api/contracts";
import { isStaleRequest } from "@/lib/api/client";

const terminalStatuses = new Set(["succeeded", "failed", "cancelled"]);

type ProgressState = "connecting" | "connected" | "reconnecting" | "timed out" | "unavailable" | "closed";
type FollowOptions = {
  projectId: string;
  operationId: string;
  statusUrl: string;
  eventsUrl?: string;
  signal: AbortSignal;
  onOperation: (operation: Operation) => void;
  onState: (state: ProgressState) => void;
  onTerminal: (operation: Operation) => void;
};

function validateOperationUrl(value: string, projectId: string, operationId: string, suffix: "" | "/events") {
  const url = new URL(value, window.location.origin);
  if (
    url.origin !== window.location.origin ||
    url.pathname !==
      `/api/v1/projects/${encodeURIComponent(projectId)}/resource-operations/${encodeURIComponent(operationId)}${suffix}` ||
    url.search ||
    url.hash
  )
    throw new Error("Operation URL is not an allowed same-origin route");
  return url.pathname;
}

export async function followOperation({
  projectId,
  operationId,
  statusUrl,
  eventsUrl,
  signal,
  onOperation,
  onState,
  onTerminal,
}: FollowOptions) {
  if (!/^[0-9a-f-]{36}$/i.test(operationId)) throw new Error("Operation identifier is invalid");
  validateOperationUrl(statusUrl, projectId, operationId, "");
  const safeEvents = eventsUrl ? validateOperationUrl(eventsUrl, projectId, operationId, "/events") : null;

  if (!safeEvents) {
    let failures = 0;
    while (!signal.aborted) {
      onState(failures ? "reconnecting" : "connecting");
      try {
        const operation = await getOperation(projectId, operationId, signal);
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

  let terminalNotified = false;
  await followEventStream<Operation>({
    signal,
    connect: (onEvent, lastEventId, onOpen) =>
      streamOperationEvents(
        safeEvents,
        signal,
        (event) => {
          if (event.type === "stream.timeout") {
            onState("timed out");
            return;
          }
          onEvent(event);
        },
        lastEventId,
        onOpen,
      ),
    reconcile: (currentSignal) => getOperation(projectId, operationId, currentSignal),
    parseSnapshot: (event) => {
      if (event.type !== "operation.snapshot" && event.type !== "operation.terminal") return null;
      try {
        const operation = JSON.parse(event.data) as Operation;
        return operation.id === operationId ? operation : null;
      } catch {
        return null;
      }
    },
    applySnapshot: (operation) => {
      onOperation(operation);
      if (terminalStatuses.has(operation.status) && !terminalNotified) {
        terminalNotified = true;
        onState("closed");
        onTerminal(operation);
      }
    },
    isTerminal: (operation) => terminalStatuses.has(operation.status),
    onState: (state) => onState(state),
  });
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
