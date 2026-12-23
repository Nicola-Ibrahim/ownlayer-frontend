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
    assert.equal(init.body, undefined);
    return new Response(null, { status: 204 });
  };
  await client.api("auth/logout", { method: "POST" });
});
globalThis.__clientTestClient = client;
const eventsSource = (await readFile(new URL("../src/lib/api/events.ts", import.meta.url), "utf8")).replace(
  /^import .* from .*;\n/gm,
  "",
);
const eventsCompiled = ts.transpileModule(
  `const client = globalThis.__clientTestClient; const ApiError = client.ApiError; const StaleApiRequest = client.StaleApiRequest; const handleAuthenticationExpired = client.handleAuthenticationExpired; const isStaleRequest = client.isStaleRequest;\n${eventsSource}`,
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
      "http://localhost/api/v1/projects/11111111-1111-4111-8111-111111111111/resource-operations/123e4567-e89b-12d3-a456-426614174000/events",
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
    "/api/v1/projects/11111111-1111-4111-8111-111111111111/resource-operations/123e4567-e89b-12d3-a456-426614174000/events",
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
      "https://elsewhere.example/api/v1/projects/11111111-1111-4111-8111-111111111111/resource-operations/123/events",
      new AbortController().signal,
      () => {},
    ),
    /same-origin/,
  );
  assert.equal(called, false);
});

test("shared event follower reconnects with the last event ID and reconciles terminal state", async () => {
  const controller = new AbortController();
  let connection = 0;
  let reconciliations = 0;
  const snapshots = [];
  await eventTransport.followEventStream({
    signal: controller.signal,
    connect: async (onEvent, lastEventId) => {
      connection += 1;
      if (connection === 1) {
        onEvent({ id: "event-1", type: "build.snapshot", data: '{"status":"running"}' });
        throw new Error("connection dropped");
      }
      assert.equal(lastEventId, "event-1");
      onEvent({ id: "event-2", type: "build.terminal", data: '{"status":"succeeded"}' });
    },
    reconcile: async () => {
      reconciliations += 1;
      return reconciliations === 1 ? { status: "running" } : { status: "succeeded" };
    },
    parseSnapshot: (event) =>
      event.type === "build.snapshot" || event.type === "build.terminal" ? JSON.parse(event.data) : null,
    applySnapshot: (snapshot) => snapshots.push(snapshot.status),
    isTerminal: (snapshot) => snapshot.status === "succeeded",
    retryDelay: () => 0,
  });
  assert.equal(connection, 2);
  assert.deepEqual(snapshots, ["running", "running", "succeeded", "succeeded"]);
});

test("shared event follower falls back to status polling after repeated stream failures", async () => {
  const controller = new AbortController();
  let connections = 0;
  let reconciliations = 0;
  const states = [];
  await eventTransport.followEventStream({
    signal: controller.signal,
    connect: async () => {
      connections += 1;
      throw new Error("stream unavailable");
    },
    reconcile: async () => {
      reconciliations += 1;
      return { status: reconciliations === 4 ? "succeeded" : "running" };
    },
    parseSnapshot: () => null,
    applySnapshot: () => {},
    isTerminal: (snapshot) => snapshot.status === "succeeded",
    retryDelay: () => 0,
    fallbackIntervalMs: 0,
    onState: (state) => states.push(state),
  });
  assert.equal(connections, 3);
  assert.equal(reconciliations, 4);
  assert.ok(states.includes("unavailable"));
});

test("shared event follower bounds clean but premature stream closures", async () => {
  const controller = new AbortController();
  let connections = 0;
  let reconciliations = 0;
  await eventTransport.followEventStream({
    signal: controller.signal,
    connect: async () => {
      connections += 1;
    },
    reconcile: async () => {
      reconciliations += 1;
      return { status: reconciliations === 3 ? "succeeded" : "running" };
    },
    parseSnapshot: () => null,
    applySnapshot: () => {},
    isTerminal: (snapshot) => snapshot.status === "succeeded",
    maxFailures: 2,
    retryDelay: () => 0,
    fallbackIntervalMs: 0,
  });
  assert.equal(connections, 2);
  assert.equal(reconciliations, 3);
});

const apiModuleSource = async (file, bindings) => {
  const raw = await readFile(new URL(`../src/lib/api/${file}`, import.meta.url), "utf8");
  const source = raw.replace(/^import[\s\S]*?from ["'][^"']+["'];\n/gm, "");
  const prefix = Object.entries(bindings)
    .map(([name]) => `const ${name} = globalThis.__apiModuleBindings.${name};`)
    .join("\n");
  const output = ts.transpileModule(`${prefix}\n${source}`, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(output).toString("base64"));
};

test("resource and delivery API calls match backend paths, methods, headers and bodies", async () => {
  const calls = [];
  globalThis.__apiModuleBindings = {
    api: async (path, init = {}) => {
      calls.push({ path, init });
      return {};
    },
    streamEvents: async () => {},
  };
  const resources = await apiModuleSource("resources.ts", { api: true });
  const delivery = await apiModuleSource("delivery.ts", { api: true, streamEvents: true });

  await resources.getResourceCatalog("project/one");
  assert.equal(calls.at(-1).path, "projects/project%2Fone/catalog");
  await resources.requestResource("project-one", "key-1", {
    environment_id: "environment-1",
    version: "16",
    display_name: "Preview database",
    template_id: "postgresql",
    target_id: "server-1",
    size_id: "small",
    ttl_seconds: 3600,
  });
  assert.equal(calls.at(-1).path, "projects/project-one/resources");
  assert.equal(calls.at(-1).init.method, "POST");
  assert.equal(calls.at(-1).init.headers["Idempotency-Key"], "key-1");
  assert.deepEqual(JSON.parse(calls.at(-1).init.body), {
    environment_id: "environment-1",
    version: "16",
    display_name: "Preview database",
    template_id: "postgresql",
    target_id: "server-1",
    size_id: "small",
    ttl_seconds: 3600,
  });
  await resources.getResourceConnection("project-one", "resource-1");
  assert.equal(calls.at(-1).init.method, "POST");
  assert.equal(calls.at(-1).init.body, undefined);

  await delivery.listBuilds("project-one", "repository-1");
  assert.equal(calls.at(-1).path, "projects/project-one/builds?repository_id=repository-1");
  await delivery.retryBuild("project-one", "build-1");
  assert.equal(calls.at(-1).path, "projects/project-one/builds/build-1/retry");
  assert.equal(calls.at(-1).init.body, undefined);
  await delivery.actOnWorkflowRun("project-one", "repository-1", "run-1", "cancel");
  assert.equal(
    calls.at(-1).path,
    "projects/project-one/repositories/repository-1/workflow-runs/run-1/cancel",
  );
  assert.equal(calls.at(-1).init.method, "POST");
  assert.equal(calls.at(-1).init.body, undefined);
});

test("server SSE requires exactly one valid operation_id query parameter", async () => {
  globalThis.window = { location: { origin: "http://localhost" } };
  globalThis.fetch = async () =>
    new Response(
      new ReadableStream({
        start(controller) {
          controller.close();
        },
      }),
      {
        headers: { "Content-Type": "text/event-stream" },
      },
    );
  const signal = new AbortController().signal;
  const base =
    "/api/v1/organizations/11111111-1111-4111-8111-111111111111/servers/22222222-2222-4222-8222-222222222222/verification/events";
  await eventTransport.streamServerOperationEvents(
    `${base}?operation_id=33333333-3333-4333-8333-333333333333`,
    signal,
    () => {},
  );
  await assert.rejects(
    eventTransport.streamServerOperationEvents(base, signal, () => {}),
    /allowed same-origin route/,
  );
  await assert.rejects(
    eventTransport.streamServerOperationEvents(`${base}?operation_id=bad`, signal, () => {}),
    /allowed same-origin route/,
  );
  await assert.rejects(
    eventTransport.streamServerOperationEvents(
      `${base}?operation_id=33333333-3333-4333-8333-333333333333&operation_id=44444444-4444-4444-8444-444444444444`,
      signal,
      () => {},
    ),
    /allowed same-origin route/,
  );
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

test("the API proxy identifies every supported SSE endpoint", () => {
  const projectId = "11111111-1111-4111-8111-111111111111";
  const repositoryId = "22222222-2222-4222-8222-222222222222";
  const operationId = "33333333-3333-4333-8333-333333333333";
  assert.equal(
    proxyPolicy.isEventStreamRequest(
      "GET",
      `projects/${projectId}/resource-operations/${operationId}/events`,
    ),
    true,
  );
  assert.equal(
    proxyPolicy.isEventStreamRequest("GET", `projects/${projectId}/builds/${operationId}/events`),
    true,
  );
  assert.equal(
    proxyPolicy.isEventStreamRequest("GET", `projects/${projectId}/deployments/${operationId}/events`),
    true,
  );
  assert.equal(
    proxyPolicy.isEventStreamRequest(
      "POST",
      `projects/${projectId}/resource-operations/${operationId}/events`,
    ),
    false,
  );
  assert.equal(
    proxyPolicy.isEventStreamRequest(
      "GET",
      `organizations/${projectId}/servers/${repositoryId}/verification/events`,
    ),
    true,
  );
  assert.equal(proxyPolicy.isEventStreamRequest("GET", "projects/project/events"), false);
});

const fixtureSource = await readFile(new URL("../src/lib/sample/fixtures.ts", import.meta.url), "utf8");
const fixtureCompiled = ts.transpileModule(fixtureSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
globalThis.__sampleFixtureModule = await import(
  "data:text/javascript;base64," + Buffer.from(fixtureCompiled).toString("base64")
);
const sampleApiSource = (
  await readFile(new URL("../src/lib/sample/api.ts", import.meta.url), "utf8")
).replace(/^import \* as sample from .*;\n/m, "const sample = globalThis.__sampleFixtureModule;\n");
const sampleApiCompiled = ts.transpileModule(sampleApiSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const sampleApi = await import(
  "data:text/javascript;base64," + Buffer.from(sampleApiCompiled).toString("base64")
);
test("sample API keeps project and repository member routes distinct", () => {
  const projectMembers = sampleApi.getSampleApiResponse("projects/sample-project/members");
  const repositoryMembers = sampleApi.getSampleApiResponse(
    "projects/sample-project/repositories/11111111-1111-4111-8111-111111111111/members",
  );
  assert.equal(projectMembers[0].role, "admin");
  assert.equal(projectMembers[0].username, "nicolai");
  assert.deepEqual(repositoryMembers, [
    { user_id: "sample-user-maya", role: "editor" },
    { user_id: "sample-user-alex", role: "viewer" },
  ]);
});

const resourceApiSource = await readFile(new URL("../src/lib/api/resources.ts", import.meta.url), "utf8");
test("lease renewal is typed as an immediate Resource response, not an accepted operation", () => {
  assert.match(resourceApiSource, /renewResource[\s\S]*?api<Resource>/);
  assert.doesNotMatch(
    resourceApiSource.match(/export const renewResource[\s\S]*?\n};/)?.[0] ?? "",
    /AcceptedResourceOperation/,
  );
});
