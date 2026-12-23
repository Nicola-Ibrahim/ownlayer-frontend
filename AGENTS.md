# AGENTS.md

## Stack

- Next.js App Router, React, TypeScript (strict), Tailwind CSS v4
- npm, ESLint, Prettier, Playwright
- Docker standalone runtime

## Architecture

- Follow the installed Next.js App Router conventions.
- Keep public, authentication and dashboard route ownership under `src/app/`; preserve URL paths when moving route files.
- Use nested layouts for real shared shell, authentication or access boundaries. Use route groups only when they define a meaningful shared layout or ownership boundary, not to rename folders.
- Preserve Next.js-generated instruction blocks in this file when they are present.
- Keep `page.tsx` and `layout.tsx` as Server Components focused on route params, metadata, access/layout composition and route-local component composition.
- Put interactive behavior in focused Client Components under the owning route's `_components/` directory. Pass only serializable route data across the Server/Client boundary.
- Keep route-specific components, hooks and types close to their route. Place UI reused across unrelated routes in `components/ui/` or `components/layout/` according to its responsibility.
- Keep shared application navigation and shells in `components/layout/`; keep reusable controls and presentation primitives in `components/ui/`.
- Use `providers/` only for genuinely shared state.
- Centralize backend contracts and transport in `lib/api/`.
- Keep server-only configuration and credentials outside client bundles. Browser requests use the same-origin API route handler.
- Avoid redundant architectural layers and generic abstraction folders.

## Backend Integration

- Route browser API requests through the same-origin proxy.
- Follow actual backend contracts.
- Backend owns business logic, authorization and third-party integrations.
- Preserve authentication, CSRF, SSE and request cancellation.
- Handle loading, empty, error and operation states explicitly.
- Use `loading.tsx`, `error.tsx` and `not-found.tsx` at route-segment boundaries when those states are shared by the segment; keep operation-specific feedback with the interactive component.

## Design

- Follow `DESIGN.md` and approved Figma designs.
- Use Tailwind utilities and semantic design tokens.
- Reserve custom CSS for exceptional styling requirements.
- Preserve accessibility, responsive layouts and both themes.

## Development

- Prefer simple, typed and maintainable implementations.
- Remove redundant code and unused files.
- Avoid unnecessary dependencies and abstractions.
- Use clear, responsibility-oriented file names.
- Keep documentation concise and diagram-first using Mermaid.
- Execute directly; delegate only when explicitly requested.
- Validate affected code with lint, type checking, tests and build.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
