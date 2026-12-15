import { ApiError, StaleApiRequest, handleAuthenticationExpired } from "@/lib/api/client";

export async function streamOperationEvents(
  eventsUrl: string,
  signal: AbortSignal,
  onEvent: (event: { id?: string; type: string; data: string }) => void,
  lastEventId?: string,
  onOpen?: () => void,
) {
  return streamEvents(
    eventsUrl,
    /^\/api\/v1\/operations\/[0-9a-f-]+\/events$/i,
    signal,
    onEvent,
    lastEventId,
    onOpen,
  );
}

export async function streamEvents(
  eventsUrl: string,
  allowedPath: RegExp,
  signal: AbortSignal,
  onEvent: (event: { id?: string; type: string; data: string }) => void,
  lastEventId?: string,
  onOpen?: () => void,
) {
  const url = new URL(eventsUrl, window.location.origin);
  if (url.origin !== window.location.origin || !allowedPath.test(url.pathname) || url.search || url.hash)
    throw new Error("The operation event URL is not an allowed same-origin route");
  const headers = new Headers({ Accept: "text/event-stream" });
  if (lastEventId) headers.set("Last-Event-ID", lastEventId);
  const response = await fetch(url, {
    method: "GET",
    headers,
    credentials: "same-origin",
    cache: "no-store",
    signal,
  });
  if (response.status === 401) {
    handleAuthenticationExpired();
    throw new StaleApiRequest();
  }
  if (
    !response.ok ||
    !response.body ||
    !response.headers.get("content-type")?.toLowerCase().startsWith("text/event-stream")
  )
    throw new ApiError(`Operation stream unavailable (${response.status})`, response.status);
  onOpen?.();
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const parseFrame = (frame: string) => {
    let id: string | undefined;
    let type = "message";
    const data: string[] = [];
    for (const line of frame.split(/\r?\n/)) {
      if (!line || line.startsWith(":")) continue;
      const colon = line.indexOf(":");
      const field = colon < 0 ? line : line.slice(0, colon);
      const value = colon < 0 ? "" : line.slice(colon + 1).replace(/^ /, "");
      if (field === "id" && !value.includes("\0")) id = value;
      else if (field === "event") type = value;
      else if (field === "data") data.push(value);
    }
    if (data.length) onEvent({ id, type, data: data.join("\n") });
  };
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      let boundary;
      while ((boundary = buffer.search(/\r?\n\r?\n/)) >= 0) {
        const frame = buffer.slice(0, boundary);
        const delimiter = buffer.slice(boundary).match(/^\r?\n\r?\n/)?.[0] ?? "\n\n";
        buffer = buffer.slice(boundary + delimiter.length);
        parseFrame(frame);
      }
      if (done) break;
    }
    if (buffer.trim()) parseFrame(buffer);
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}
