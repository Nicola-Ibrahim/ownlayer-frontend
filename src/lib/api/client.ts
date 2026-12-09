"use client";
type SessionEnvelope = {
    csrf_token?: string;
    principal: {
        csrf_token?: string;
    };
};
export class ApiError extends Error {
    constructor(message: string, readonly status: number) { super(message); }
}
export class StaleApiRequest extends Error {
}
let csrfToken = "";
let generation = 0;
let projectId: string | null = null;
let onExpired: (() => void) | null = null;
export const apiGeneration = () => generation;
export const isApiGenerationCurrent = (value: number) => value === generation;
export const isStaleRequest = (cause: unknown) => cause instanceof StaleApiRequest;
export function advanceApiGeneration() { generation += 1; return generation; }
export function beginAuthenticatedMutation() { generation += 1; return generation; }
export function beginSessionTransition() { generation += 1; projectId = null; csrfToken = ""; return generation; }
export function setSession(envelope: SessionEnvelope) { csrfToken = envelope.csrf_token ?? envelope.principal.csrf_token ?? ""; }
export function setActiveProject(id: string | null) { projectId = id; }
export function setAuthenticationExpiryHandler(handler: (() => void) | null) { onExpired = handler; }
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
    const requestGeneration = generation;
    const pathProject = /^projects\/([^/]+)/.exec(path)?.[1];
    const ensureCurrent = () => {
        if (requestGeneration !== generation || (pathProject && pathProject !== projectId))
            throw new StaleApiRequest();
    };
    if (pathProject && pathProject !== projectId)
        throw new StaleApiRequest();
    const headers = new Headers(init.headers);
    if (init.body && !headers.has("Content-Type"))
        headers.set("Content-Type", "application/json");
    if (init.method && init.method !== "GET" && csrfToken && !headers.has("X-CSRF-Token"))
        headers.set("X-CSRF-Token", csrfToken);
    let response: Response;
    try {
        response = await fetch(`/api/v1/${path}`, { ...init, headers, cache: "no-store", credentials: "same-origin" });
    }
    catch (cause) {
        ensureCurrent();
        throw cause;
    }
    ensureCurrent();
    if (!response.ok) {
        let message = `Request failed (${response.status})`;
        try {
            const body = await response.json();
            ensureCurrent();
            const nested = body.error && typeof body.error === "object" ? body.error.message : undefined;
            message = typeof body.detail === "string" ? body.detail : typeof body.message === "string" ? body.message : typeof nested === "string" ? nested : typeof body.code === "string" ? body.code.replaceAll("_", " ") : message;
        }
        catch { /* no JSON error body */ }
        ensureCurrent();
        if (response.status === 401 && path !== "auth/login") {
            onExpired?.();
            throw new StaleApiRequest();
        }
        throw new ApiError(message, response.status);
    }
    if (response.status === 204)
        return undefined as T;
    const result = await response.json() as T;
    ensureCurrent();
    return result;
}

export async function streamOperationEvents(eventsUrl: string, signal: AbortSignal, onEvent: (event: { id?: string; type: string; data: string }) => void, lastEventId?: string, onOpen?: () => void) {
    const url = new URL(eventsUrl, window.location.origin);
    if (url.origin !== window.location.origin || !/^\/api\/v1\/operations\/[0-9a-f-]+\/events$/i.test(url.pathname) || url.search || url.hash)
        throw new Error("The operation event URL is not an allowed same-origin route");
    const headers = new Headers({ Accept: "text/event-stream" });
    if (lastEventId) headers.set("Last-Event-ID", lastEventId);
    const response = await fetch(url, { method: "GET", headers, credentials: "same-origin", cache: "no-store", signal });
    if (response.status === 401) { onExpired?.(); throw new StaleApiRequest(); }
    if (!response.ok || !response.body || !response.headers.get("content-type")?.toLowerCase().startsWith("text/event-stream")) throw new ApiError(`Operation stream unavailable (${response.status})`, response.status);
    onOpen?.();
    const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = "";
    const parseFrame = (frame: string) => {
        let id: string | undefined; let type = "message"; const data: string[] = [];
        for (const line of frame.split(/\r?\n/)) { if (!line || line.startsWith(":")) continue; const colon = line.indexOf(":"); const field = colon < 0 ? line : line.slice(0, colon); const value = colon < 0 ? "" : line.slice(colon + 1).replace(/^ /, ""); if (field === "id" && !value.includes("\0")) id = value; else if (field === "event") type = value; else if (field === "data") data.push(value); }
        if (data.length) onEvent({ id, type, data: data.join("\n") });
    };
    try { while (true) { const { value, done } = await reader.read(); buffer += decoder.decode(value, { stream: !done }); let boundary; while ((boundary = buffer.search(/\r?\n\r?\n/)) >= 0) { const frame = buffer.slice(0, boundary); const delimiter = buffer.slice(boundary).match(/^\r?\n\r?\n/)?.[0] ?? "\n\n"; buffer = buffer.slice(boundary + delimiter.length); parseFrame(frame); } if (done) break; } if (buffer.trim()) parseFrame(buffer); } finally { await reader.cancel().catch(() => undefined); }
}
