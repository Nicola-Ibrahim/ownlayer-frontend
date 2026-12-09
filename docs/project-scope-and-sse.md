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

Resource requests return accepted work with backend supplied `status_url`, `events_url`, `resource_id` and `operation_id` values. The client validates both URLs against the same origin and expected `/api/v1/operations/{id}` route before streaming or reconciling.

```mermaid
sequenceDiagram
  participant UI as Resource UI
  participant Proxy as Next.js proxy
  participant API as FastAPI
  UI->>Proxy: POST /projects/{projectId}/resources + idempotency key
  Proxy->>API: Authorized request
  API-->>UI: 202 AcceptedWork with status/events URLs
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

The event stream is best effort and carries no durable history. The UI treats connection state separately from operation status, retries with bounded backoff, reconciles after reconnects and stops subscriptions on terminal state, logout, project change or unmount. Project/repository authorization remains enforced by the backend on every request.
