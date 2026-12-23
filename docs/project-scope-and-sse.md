# Project scope and resource operation flow

Project selection follows the URL and the backend session contract. Project scoped API responses are guarded by the shared client generation, and route content mounts only after project selection succeeds.

```mermaid
flowchart LR
  Directory[Project directory] -->|Open project ID| Route[Project route]
  Route -->|POST auth/project| Session[Backend session]
  Session -->|authorized principal + CSRF| Scoped[Project scoped workspace]
  Scoped -->|typed API calls| Proxy[Same origin Next.js proxy]
  Proxy -->|cookie + project path| API[FastAPI authorization]
  API -->|real response| Scoped
```

Provision and delete requests return `AcceptedResourceOperation` with backend-supplied project-scoped status/event URLs and operation IDs. Lease renewal is synchronous and returns an updated `ResourceView`; it does not create an operation. The resource operation follower validates same-origin, project-scoped URLs before streaming or reconciling. Operation JSON APIs live in `lib/api/operations.ts`; SSE transport lives separately in `lib/api/events.ts`.

```mermaid
sequenceDiagram
  participant UI as Resource UI
  participant Proxy as Next.js proxy
  participant API as FastAPI
  UI->>Proxy: POST /projects/{projectId}/resources + idempotency key
  Proxy->>API: Authorized request
  API-->>UI: 202 AcceptedResourceOperation with status/events URLs
  UI->>Proxy: GET returned events_url
  Proxy->>API: GET events + Last-Event-ID
  loop Committed snapshots
    API-->>Proxy: operation.snapshot
    Proxy-->>UI: text/event-stream frame
  end
  API-->>UI: operation.terminal or stream.timeout
  UI->>Proxy: GET returned status_url
  Proxy->>API: Reconcile latest operation snapshot
  API-->>UI: Current operation state
```

The event stream is best effort and carries no durable history. The UI treats connection state separately from operation status, forwards opaque Last-Event-ID values, retries a bounded number of times, protects newer stream events from an older in-flight snapshot, and fetches only the affected resource after a terminal event. Project changes and unmount abort streams. The backend does not expose an active-operation discovery endpoint, so refresh recovery is limited to operation IDs returned by mutations while the resource page remains mounted. The activity route displays an unavailable state because persistent activity history is not part of the backend contract. Repository editors also lack an effective capability field in `RepositoryView`; see [backend contract gaps](backend-contract-gaps.md). Project/repository authorization remains enforced by the backend on every request.
