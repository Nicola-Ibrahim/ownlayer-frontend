# 🖥️ Developers-Hub Dashboard

**A project-centric control plane for repositories, delivery and temporary infrastructure.**

`Next.js 16` · `React 19` · `TypeScript` · `App Router` · `CSS`

[Project overview](../README.md) · [Frontend diagrams](docs/README.md) · [Backend API](../backend/README.md) · [System architecture](../docs/architecture.md)

## What developers see

| Workspace             | Capability                                                                                                                                |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Projects**          | Searchable directory of accessible projects at `/dashboard/projects`                                                                      |
| **Project workspace** | Overview, repositories, GitHub delivery, resources, activity availability, integrations and settings at `/dashboard/projects/[projectId]` |
| **Resources**         | Request databases, inspect status, extend leases, reveal connections and delete                                                           |
| **Delivery**          | Repository workflows, runs, logs and deployment status from GitHub Actions                                                                |
| **Account**           | Sign in, profile, password, sessions, tokens and security history                                                                         |
| **Sample workspace**  | Five-project fictional, read-only workspace at `/preview` (also linked from `/demo`) — no backend access required                         |

See the [page-by-page design map](docs/design-map.md) for the mapping from every supplied ZIP screen to its application route and route-local component.

## Frontend architecture

### C4 Level 3 — Dashboard components

The browser accesses FastAPI through a **same-origin Next.js API proxy**. Next.js owns presentation and session-aware navigation; FastAPI owns authorization and infrastructure state.

![Next.js dashboard component architecture](docs/diagrams/frontend-components.svg)

[Editable draw.io source](docs/diagrams/frontend-components.drawio)

The current project routing, operation stream sequence and verified backend contract gaps are described in [project scope and SSE](docs/project-scope-and-sse.md) and [backend contract gaps](docs/backend-contract-gaps.md).

### Key UI boundaries

- **Identity:** the server manages an HttpOnly session cookie; browser mutations use an in-memory CSRF token. Session and project contracts live in `src/lib/api/identity.ts` and `projects.ts`.
- **Project switching:** URLs select the session project through the existing backend contract; the workspace provider rejects stale state after user/project changes.
- **Secrets:** resource connection credentials are requested only when the user opens the connection view.
- **Permissions:** the UI reflects allowed operations but never replaces backend authorization checks.
- **Progress:** provisioning and deletion use accepted operation IDs and URLs; lease renewal is synchronous and updates from its returned resource. The shared operation follower validates same-origin paths, forwards Last-Event-ID, guards status snapshots against newer stream events, and reconciles the affected resource after a terminal event. See [backend contract gaps](docs/backend-contract-gaps.md) for the current limits on operation discovery and repository editor capabilities.

### Server-side API proxy

The dynamic `src/app/api/v1/[...path]/route.ts` route runs in Node.js. It uses a server-only `BACKEND_URL`, checks allowed methods, validates origins for mutations, and requires a CSRF header except for login and the authenticated CSRF bootstrap endpoint. The bootstrap still requires a same-origin `Origin`. The proxy forwards selected headers/cookies and propagates upstream responses without caching authenticated data. Operation SSE forwards `Last-Event-ID`, preserves streaming headers, uses request cancellation and does not apply the regular 30-second timeout. The backend remains responsible for validating sessions and permissions.

## Frontend hosting

The frontend can be deployed separately from the FastAPI backend. The existing Dockerfile builds a Next.js standalone Node.js runtime, not a static site.

![Independent frontend hosting alternatives](docs/diagrams/frontend-hosting.svg)

[Editable draw.io source](docs/diagrams/frontend-hosting.drawio) · [Backend hosting](../backend/README.md#aws-server-deployment)

| Option                        | Fit for current code                                                                                                                            |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **Next.js standalone server** | Closest fit. Deploy as a separate Node.js process/container, on AWS or another host. Configure HTTPS, backend connectivity and trusted origins. |
| **Cloudflare Workers**        | Proposed. Verify Next.js adapter/runtime support, dynamic proxy, cookie forwarding, request origin and streaming behavior before adopting.      |
| **S3 + CloudFront**           | Proposed static option. S3 cannot execute the dynamic Next.js proxy; requires static export compatibility and an API/authentication redesign.   |
| **Cloudflare Pages (static)** | Same constraint as static S3 hosting; requires refactoring or an appropriate separate server/edge proxy.                                        |

Choose one frontend deployment, not all of them. No alternative is claimed to be live. Keep browser-facing authentication, CSRF and backend access boundaries under review when changing hosts. Normal proxy requests use a bounded timeout; authorized operation SSE uses a separate streaming path without the normal 30-second total timeout.

## Run locally

Requires Node.js 22+, npm and a reachable backend. From `frontend/`:

```bash
npm ci
BACKEND_URL=http://127.0.0.1:8000 npm run dev
```

Open `http://127.0.0.1:3000`. `BACKEND_URL` is server-side only; use `http://api:8000` inside Docker Compose (see [`.env.example`](.env.example)). Configure the backend's allowed browser origins for authenticated mutations.

To run the complete core stack from the repository root, use:

```bash
./scripts/dev.sh up
```

The demo is available without an account. Actual infrastructure actions require an operator-created account, authorized project and enabled provider.

## Code map

| Concern                                      | Location                                                                                                                                                                                        |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Routes, layouts and page boundaries          | [`src/app/`](src/app/)                                                                                                                                                                          |
| Active session and project                   | [`src/providers/workspace-provider.tsx`](src/providers/workspace-provider.tsx) and [`src/app/dashboard/projects/[projectId]/_components/`](src/app/dashboard/projects/[projectId]/_components/) |
| Resource lifecycle UI                        | [`src/app/dashboard/projects/[projectId]/resources/_components/`](src/app/dashboard/projects/[projectId]/resources/_components/)                                                                |
| Repository, integration and delivery screens | Project route components under [`src/app/dashboard/projects/[projectId]/`](src/app/dashboard/projects/[projectId]/)                                                                             |
| Shared delivery and repository API contracts | [`src/lib/api/`](src/lib/api/)                                                                                                                                                                  |
| Sign-in and administration                   | [`src/app/login/_components/`](src/app/login/_components/) and [`src/app/dashboard/account/_components/`](src/app/dashboard/account/_components/)                                               |
| API proxy                                    | [`src/app/api/v1/`](src/app/api/v1/)                                                                                                                                                            |
| Shared design tokens                         | [`src/styles/tokens.css`](src/styles/tokens.css) · Global reset                                                                                                                                 | [`src/app/globals.css`](src/app/globals.css) · Shared presentation and route-owned CSS Modules cover their respective styles |

CI runs formatting checks, ESLint, TypeScript, Node API-client regressions, the Playwright preview smoke flow, and a production build.

## Verify

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run build
```

Delivery and repository actions require the configured backend GitHub connector. The frontend does not create applications, deploy arbitrary images, or expose project creation because those capabilities are not part of the verified contract.

For server-side contracts, security and provisioning workflows, see the [Backend README](../backend/README.md).
