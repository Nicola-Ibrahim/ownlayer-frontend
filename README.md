# Ownlayer frontend

**Customer-owned application delivery. Your code. Your infrastructure. Your control.**

`Next.js 16` · `React 19` · `TypeScript` · `App Router` · `CSS`

[Project overview](../README.md) · [Frontend diagrams](docs/README.md) · [Backend API](../backend/README.md) · [System architecture](../docs/architecture.md)

## What developers see

| Area                       | Capability                                                                                                                                                                                                                   |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Public product site**    | Ownlayer positioning, customer ownership, the Connect → Configure → Deploy → Operate journey, theme switching and an illustrative delivery path                                                                              |
| **Projects**               | Searchable directory of accessible projects at `/dashboard/projects`; organization and project creation are supported by the current backend API                                                                             |
| **Project workspace**      | Overview, GitHub and local source import, source inspection, service and environment management, customer VPS infrastructure, hosting setup, delivery, temporary resources and settings at `/dashboard/projects/[projectId]` |
| **Resources**              | Request databases, inspect status, extend leases, reveal connections and delete                                                                                                                                              |
| **Delivery**               | Repository workflows, runs, logs and deployment status from GitHub Actions                                                                                                                                                   |
| **Account**                | Invitation acceptance, sign in, profile, password and active session management                                                                                                                                              |
| **Local sample workspace** | Development-only read-only sample data inside the real dashboard; enter from the sign-in page                                                                                                                                |

See [DESIGN.md](DESIGN.md) for the approved Figma screen inventory and [page-by-page design map](docs/design-map.md) for the route and component mapping. The local sample workspace is available only in development and never sends requests or changes to the backend.

## Frontend architecture

### C4 Level 3 — Dashboard components

The browser accesses FastAPI through a **same-origin Next.js API proxy**. Next.js owns presentation and session-aware navigation; FastAPI owns authorization and infrastructure state.

![Next.js dashboard component architecture](docs/diagrams/frontend-components.svg)

[Editable draw.io source](docs/diagrams/frontend-components.drawio)

The current project routing, operation stream sequence and verified backend contract gaps are described in [project scope and SSE](docs/project-scope-and-sse.md) and [backend contract gaps](docs/backend-contract-gaps.md).

### Key UI boundaries

- **Identity:** the server manages an HttpOnly session cookie; browser mutations use an in-memory CSRF token. Beta invitation acceptance and username/password login are separate from GitHub authorization. Session and project contracts live in `src/lib/api/identity.ts` and `projects.ts`.
- **Project switching:** the selected project is local route context. Project-scoped requests use its URL identifier; the backend continues to authorize each request. The workspace provider rejects stale responses after user/project changes.
- **Secrets:** resource connection credentials are requested only when the user opens the connection view.
- **Permissions:** the UI reflects allowed operations but never replaces backend authorization checks.
- **Progress:** provisioning and deletion use accepted operation IDs and URLs; lease renewal is synchronous and updates from its returned resource. The shared operation follower validates same-origin paths, forwards Last-Event-ID, guards status snapshots against newer stream events, and reconciles the affected resource after a terminal event. See [backend contract gaps](docs/backend-contract-gaps.md) for the current limits on operation discovery and repository editor capabilities.
- **Hosting setup:** source preparation results feed the supported FastAPI/VPS blueprint. VPS private keys are submitted once and cleared from the browser form; verification and runtime configuration use backend operation status. The configuration proposal is reviewed and merged in GitHub before delivery credentials or environments are configured.
- **Local source import:** ZIP bytes are uploaded through the same-origin proxy for backend review. The page displays per-file warnings and requires archive exclusions or explicit acknowledgements before publishing to a new private GitHub repository. The backend's filename checks are indicators only and do not guarantee that credentials are absent.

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

For local UI work, choose **Enter sample workspace** on the sign-in page. It opens the real dashboard with fictional read-only data; sample mode is unavailable in production. To use live backend data and actions, sign in with an invited account and authorized project.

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

CI runs formatting checks, ESLint, TypeScript, Node API-client regressions, Playwright browser flows for the public experience, authentication, onboarding, project switching, permissions, resource renewal, the local sample workspace and retired demo URLs, and a production build. These browser tests use mocked API responses; they are not live backend integration tests.

## Verify

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run build
```

Delivery and repository actions require the configured backend GitHub connector. Invitation acceptance, username/password sign-in, organization and project creation, official GitHub authorization, repository discovery and repository association use the current backend routes. The frontend does not deploy arbitrary images or simulate successful infrastructure operations. Repository editor controls require the backend to return effective repository capabilities; until then, only project administrators receive those controls.

For server-side contracts, security and provisioning workflows, see the [Backend README](../backend/README.md).
