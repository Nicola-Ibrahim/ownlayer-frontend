# API integration

The browser calls `/api/v1/*` on the frontend origin. The Node.js proxy forwards allowed methods to `BACKEND_URL`, passes the session cookie and selected request headers, validates mutation origin and CSRF requirements, and disables caching. FastAPI remains the authorization and business-logic boundary.

## Authentication, session cookie and CSRF

```mermaid
sequenceDiagram
  participant Browser
  participant Client as API client
  participant Proxy as Next.js proxy
  participant API as FastAPI Identity
  Browser->>Client: Submit username and password
  Client->>Proxy: POST /api/v1/auth/login (same-origin)
  Proxy->>API: Forward request and Origin
  API-->>Proxy: Session cookie (HttpOnly) and CSRF token
  Proxy-->>Client: Set-Cookie and response body
  Client->>Client: Keep CSRF token in memory
  Client->>Proxy: POST /api/v1/me/browser/csrf (same-origin bootstrap)
  Proxy->>API: Forward cookie and Origin
  API-->>Client: Current principal and rotated CSRF token
  Client->>Proxy: Authenticated mutation + X-CSRF-Token
  Proxy->>API: Forward cookie and CSRF header
  API-->>Browser: Authorized result
```

Verified routes include `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/beta-invitations/accept`, `GET /api/v1/me/browser`, `POST /api/v1/me/browser/csrf`, `GET/PATCH /api/v1/me/profile` and `GET /api/v1/me/sessions`. Login and public invitation acceptance are exempt from the proxy CSRF-token header check; mutations still require the same-origin `Origin`. The authenticated CSRF bootstrap also requires same-origin validation. FastAPI sets and validates the session cookie and remains authoritative for authentication.

## Project selection and scoped requests

```mermaid
sequenceDiagram
  participant User
  participant Workspace as WorkspaceProvider
  participant Client as Typed API client
  participant Proxy as Next.js proxy
  participant API as FastAPI Hub
  User->>Workspace: Open project directory
  Workspace->>Client: GET /me/browser and bootstrap CSRF
  Workspace->>Client: GET /projects
  Client->>Proxy: GET /api/v1/projects
  Proxy->>API: Forward session cookie
  API-->>Workspace: Accessible project summaries
  User->>Workspace: Select project ID
  Workspace->>Client: Set active project and request generation
  Workspace->>Client: Read project data
  Client->>Client: Reject mismatched project or stale generation
  Client->>Proxy: GET /api/v1/projects/{project_id}/...
  Proxy->>API: Forward cookie and project-scoped path
  API->>API: Revalidate project and resource authorization
  API-->>User: Scoped result or authorization error
```

The selected project is browser route/workspace context, not an authorization grant. Project-scoped client calls must match the active project; the backend evaluates access on each request. The API exposes `GET /api/v1/projects` and `GET /api/v1/projects/{project_id}`. Organization ownership and membership do not substitute for project authorization.

## Asynchronous operations, SSE and reconciliation

```mermaid
sequenceDiagram
  participant UI as Resource route
  participant Client as API and event clients
  participant Proxy as Next.js proxy
  participant API as FastAPI Hub
  UI->>Client: Request or delete resource
  Client->>Proxy: POST/DELETE /api/v1/projects/{project_id}/resources
  Proxy->>API: Forward mutation and idempotency key
  API-->>UI: 202 operation_id, status_url and events_url
  UI->>Client: Follow returned events_url
  Client->>Proxy: GET SSE and Last-Event-ID
  Proxy->>API: Stream request without normal request timeout
  loop Available committed snapshots
    API-->>Client: Operation snapshot event
    Client-->>UI: Apply newer snapshot
  end
  Client->>Proxy: GET returned status_url
  Proxy->>API: Reconcile current operation state
  API-->>UI: Latest snapshot
  UI->>Client: Fetch affected resource after terminal state
```

The frontend validates that event URLs are same-origin and match an allowed project-scoped path, forwards opaque `Last-Event-ID` values, aborts on unmount/project change, retries a bounded number of times, and reconciles through the status URL. SSE is a progress transport; the status endpoint is authoritative. Lease renewal is synchronous and returns the updated resource.

## Verified contract limitations

- Project and repository read responses do not include the current user's effective role/capabilities. Some role-specific controls therefore remain unavailable unless the frontend has authoritative state from the current create flow; attempted operations are still enforced by FastAPI.
- Resource operations and source preparations can be read by ID and streamed, but there is no endpoint to list active operations or preparation history. IDs returned by the current action are tracked in the mounted browser view and cannot be rediscovered after refresh.
- The backend has no project activity-history endpoint; the frontend activity route displays an unavailable state and does not issue a request.
- Source-preparation results cannot be listed/latest-discovered, and service secret-reference management is not exposed as a browser API.

These limitations were checked against the current backend routes and response models. They describe absent contracts, not frontend substitutes or proposed backend behavior.

Additional verified limits:

- Organization member responses expose account IDs and roles, not names or email addresses; invitations target an existing account ID. The backend supports ownership transfer, but the current member screen does not expose a separate transfer control.
- Hosting status does not return the generated configuration-file manifest, and there is no eligible GitHub reviewer lookup. The UI links to the real review request and accepts numeric reviewer IDs without claiming they were prevalidated.
- Personal API-token and security-history APIs are absent. Account management therefore covers profile, password and browser sessions only.
- Optional AWS/Terraform API routes are feature-gated. The backend does not provide an AWS-connection list/read endpoint, and the optional Terraform path has not been validated against a live AWS account.
- Frontend browser tests use mocked API responses; they do not prove live backend, authorization-revocation, cloud-provider or infrastructure-provisioning behavior.
