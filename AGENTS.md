# AGENTS.md

## Stack

- Next.js App Router, React, TypeScript (strict), Tailwind CSS v4
- npm, ESLint, Prettier, Playwright
- Docker standalone runtime

## Architecture

- Follow official Next.js conventions.
- Organize the application around routes and nested layouts.
- Use route groups for meaningful layout boundaries.
- Keep pages and layouts focused on composition.
- Prefer Server Components; minimize client boundaries.
- Colocate route-specific components, hooks and types.
- Use `components/ui/` for reusable UI primitives.
- Use `components/layout/` for shared application layouts.
- Use `providers/` only for genuinely shared state.
- Centralize backend contracts and transport in `lib/api/`.
- Keep server-only configuration and credentials outside client bundles.
- Avoid redundant architectural layers and generic abstraction folders.

## Backend Integration

- Route browser API requests through the same-origin proxy.
- Follow actual backend contracts.
- Backend owns business logic, authorization and third-party integrations.
- Preserve authentication, CSRF, SSE and request cancellation.
- Handle loading, empty, error and operation states explicitly.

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
