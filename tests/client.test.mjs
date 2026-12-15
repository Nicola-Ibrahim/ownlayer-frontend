import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";
const source = (await readFile(new URL("../src/lib/api/client.ts", import.meta.url), "utf8")).replace(
  /^import .* from .*;\n/m,
  "const { getSampleApiResponse, isSampleWorkspaceEnabled } = globalThis.__sampleWorkspaceStub;\n",
);
globalThis.__sampleWorkspaceStub = {
  getSampleApiResponse: () => ({}),
  isSampleWorkspaceEnabled: () => false,
};
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const client = await import("data:text/javascript;base64," + Buffer.from(compiled).toString("base64"));
const envelope = { csrf_token: "synthetic-csrf", principal: { csrf_token: "synthetic-csrf" } };
test("mutations preserve CSRF and same-origin transport; empty responses work", async () => {
  client.beginSessionTransition();
  client.setSession(envelope);
  client.setActiveProject("one");
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "/api/v1/projects/one/resources");
    assert.equal(init.headers.get("X-CSRF-Token"), "synthetic-csrf");
    assert.equal(init.credentials, "same-origin");
    assert.equal(init.cache, "no-store");
    return new Response(null, { status: 204 });
  };
  assert.equal(await client.api("projects/one/resources", { method: "POST", body: "{}" }), undefined);
});
test("binary uploads preserve their explicit archive content type and raw body", async () => {
  client.beginSessionTransition();
  client.setSession(envelope);
  client.setActiveProject("one");
  const archive = new Blob(["zip-bytes"]);
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "/api/v1/projects/one/source-import/review");
    assert.equal(init.headers.get("Content-Type"), "application/zip");
    assert.equal(init.headers.get("X-CSRF-Token"), "synthetic-csrf");
    assert.equal(init.body, archive);
    return new Response(JSON.stringify({ import_id: "review-1" }));
  };
  assert.deepEqual(
    await client.api("projects/one/source-import/review", {
      method: "POST",
      headers: { "Content-Type": "application/zip" },
      body: archive,
    }),
    { import_id: "review-1" },
  );
});
test("late response is rejected after project/session generation changes", async () => {
  client.beginSessionTransition();
  client.setSession(envelope);
  client.setActiveProject("one");
  let finish;
  globalThis.fetch = () => new Promise((resolve) => (finish = resolve));
  const response = client.api("projects/one/resources");
  client.advanceApiGeneration();
  client.setActiveProject("two");
  finish(new Response(JSON.stringify({ items: [] })));
  await assert.rejects(response, client.StaleApiRequest);
  let called = false;
  globalThis.fetch = async () => {
    called = true;
  };
  await assert.rejects(client.api("projects/one/resources"), client.StaleApiRequest);
  assert.equal(called, false);
});
test("expiry callback handles 401 while outage remains a typed error", async () => {
  client.beginSessionTransition();
  let expired = 0;
  client.setAuthenticationExpiryHandler(() => expired++);
  globalThis.fetch = async () => new Response("{}", { status: 401 });
  await assert.rejects(client.api("me/browser"), client.StaleApiRequest);
  assert.equal(expired, 1);
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ detail: "Synthetic outage" }), { status: 503 });
  await assert.rejects(client.api("me/browser"), (e) => e instanceof client.ApiError && e.status === 503);
  assert.equal(expired, 1);
  await assert.rejects(client.api("auth/login"), (e) => e instanceof client.ApiError && e.status === 503);
  client.setAuthenticationExpiryHandler(null);
});
test("logout invalidates older requests without dropping its CSRF credential", async () => {
  client.beginSessionTransition();
  client.setSession(envelope);
  client.setActiveProject("one");
  const previous = client.apiGeneration();
  client.beginAuthenticatedMutation();
  assert.equal(client.isApiGenerationCurrent(previous), false);
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "/api/v1/auth/logout");
    assert.equal(init.headers.get("X-CSRF-Token"), "synthetic-csrf");
    return new Response(null, { status: 204 });
  };
  await client.api("auth/logout", { method: "POST", body: "{}" });
});
globalThis.__clientTestClient = client;
const eventsSource = (await readFile(new URL("../src/lib/api/events.ts", import.meta.url), "utf8")).replace(
  /^import .* from .*;\n/gm,
  "",
);
const eventsCompiled = ts.transpileModule(
  `const client = globalThis.__clientTestClient; const ApiError = client.ApiError; const StaleApiRequest = client.StaleApiRequest; const handleAuthenticationExpired = client.handleAuthenticationExpired;\n${eventsSource}`,
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
).outputText;
const eventTransport = await import(
  "data:text/javascript;base64," + Buffer.from(eventsCompiled).toString("base64")
);
test("operation SSE parser handles split CRLF frames, comments, multiple data lines and IDs", async () => {
  globalThis.window = { location: { origin: "http://localhost" } };
  client.beginSessionTransition();
  client.setSession(envelope);
  client.setActiveProject("one");
  const chunks = [
    'id: rev-1\r\nevent: operation.snapshot\r\ndata: {"status":\r\n',
    'data: "running"}\r\n\r\n: keep-alive\r\n\r\nid: rev-2\nevent: operation.terminal\ndata: {"status":"succeeded"}\n\n',
  ];
  globalThis.fetch = async (url, init) => {
    assert.equal(
      String(url),
      "http://localhost/api/v1/operations/123e4567-e89b-12d3-a456-426614174000/events",
    );
    assert.equal(init.headers.get("Last-Event-ID"), "rev-0");
    return new Response(
      new ReadableStream({
        start(controller) {
          for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
          controller.close();
        },
      }),
      { headers: { "Content-Type": "text/event-stream" } },
    );
  };
  const received = [];
  await eventTransport.streamOperationEvents(
    "/api/v1/operations/123e4567-e89b-12d3-a456-426614174000/events",
    new AbortController().signal,
    (event) => received.push(event),
    "rev-0",
  );
  assert.deepEqual(received, [
    { id: "rev-1", type: "operation.snapshot", data: '{"status":\n"running"}' },
    { id: "rev-2", type: "operation.terminal", data: '{"status":"succeeded"}' },
  ]);
});
test("operation SSE rejects non-proxy URLs", async () => {
  globalThis.window = { location: { origin: "http://localhost" } };
  let called = false;
  globalThis.fetch = async () => {
    called = true;
  };
  await assert.rejects(
    eventTransport.streamOperationEvents(
      "https://elsewhere.example/api/v1/operations/123/events",
      new AbortController().signal,
      () => {},
    ),
    /same-origin/,
  );
  assert.equal(called, false);
});

const proxyPolicySource = await readFile(new URL("../src/lib/api/proxy-policy.ts", import.meta.url), "utf8");
const proxyPolicyCompiled = ts.transpileModule(proxyPolicySource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const proxyPolicy = await import(
  "data:text/javascript;base64," + Buffer.from(proxyPolicyCompiled).toString("base64")
);
test("CSRF exemptions cover login, invitation acceptance, and authenticated CSRF bootstrap", () => {
  assert.equal(proxyPolicy.requiresCsrfToken("POST", "me/browser/csrf"), false);
  assert.equal(proxyPolicy.requiresCsrfToken("POST", "auth/login"), false);
  assert.equal(proxyPolicy.requiresCsrfToken("POST", "auth/beta-invitations/accept"), false);
  assert.equal(proxyPolicy.requiresCsrfToken("POST", "auth/project"), true);
  assert.equal(proxyPolicy.requiresCsrfToken("GET", "projects"), false);
  assert.equal(proxyPolicy.requiresCsrfToken("PUT", "me/browser/csrf"), true);
});

const resourceApiSource = await readFile(new URL("../src/lib/api/resources.ts", import.meta.url), "utf8");
test("lease renewal is typed as an immediate Resource response, not AcceptedWork", () => {
  assert.match(resourceApiSource, /renewResource[\s\S]*?api<Resource>/);
  assert.doesNotMatch(
    resourceApiSource.match(/export const renewResource[\s\S]*?\n};/)?.[0] ?? "",
    /AcceptedWork/,
  );
});
