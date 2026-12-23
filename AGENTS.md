# Frontend development instructions

## Stack

- Next.js App Router, React, TypeScript (strict), Tailwind CSS v4
- npm, ESLint, Prettier, Playwright
- Node.js standalone runtime

## App Router and components

- Keep public, authentication and dashboard routes under `src/app/`; preserve public URLs when moving files.
- Keep route `page.tsx` and `layout.tsx` focused on metadata, routing and composition. Prefer Server Components; put interaction in focused Client Components under the owning route's `_components/` directory.
- Colocate route-owned components and types. Use `src/components/ui/` for reusable UI primitives, `src/components/layout/` for shared shells and navigation, and `src/providers/` only for cross-route state.
- Follow Next.js loading, error and not-found conventions at route boundaries where appropriate.

## API, types and security

- Keep API contracts, requests and SSE transport in `src/lib/api/`. Browser requests use the same-origin `/api/v1` proxy.
- FastAPI owns business rules, authorization and third-party integrations. Do not treat frontend visibility as authorization.
- Keep server-only configuration and credentials out of client bundles. Preserve session-cookie, CSRF, origin validation, request cancellation and same-origin stream checks.
- Use explicit types at API and Server/Client boundaries; validate untrusted data and handle loading, empty, error and asynchronous operation states.

## Styling

- Use Tailwind utilities and semantic tokens for ordinary styling. Keep exceptional scoped selectors in route-local CSS Modules or existing shared CSS.
- Follow [DESIGN.md](DESIGN.md) and approved Figma frames. Preserve accessibility, responsive behavior and both themes.

## Development and validation

- Install with `npm ci`; run locally with `npm run dev` and configure server-only `BACKEND_URL`.
- Before completion, run the relevant checks: `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`, and `npm run build`.
- Keep documentation concise and verify links and Mermaid diagrams when editing docs. Avoid unnecessary dependencies and abstractions.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
