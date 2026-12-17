## Project Stack

- Next.js 16, React 19, TypeScript, App Router
- Tailwind CSS 4, CSS variables, npm
- CSS Modules for scoped rules that are awkward or unsafe to express with utilities
- ESLint, Prettier, Playwright
- Docker standalone deployment

## Architecture Invariants

- Follow Next.js App Router conventions.
- Prefer Server Components; use Client Components when required.
- Colocate route-specific components, styles and logic.
- Share components only when genuinely reusable.
- Centralize API contracts and requests in `src/lib/api/`.
- Preserve same-origin API proxy, session cookies, CSRF and SSE.
- Backend owns authorization and business logic.
- Do not invent unsupported backend capabilities.
- Avoid redundant abstractions and dependencies.

## Design

- Follow `DESIGN.md` for all UI/UX work.
- Preserve brand identity, design tokens and component patterns.
- When implementing Figma designs, inspect the referenced frames, variables and component variants.
- Use Tailwind utilities by default for layout, spacing, sizing, typography, color, borders, responsive behavior and interaction states.
- Use the semantic Ownlayer token utilities backed by `src/styles/tokens.css`; never replace design tokens with one-off color values.
- Keep CSS Modules for complex selectors, pseudo-elements, keyframes, and other scoped rules that would make utility class strings harder to understand. Do not duplicate utility styling in CSS Modules.
- Reuse existing React components and migrate touched screens away from legacy custom styles as part of the redesign.
- Keep Figma, DESIGN.md and CSS tokens synchronized.
- Verify affected pages in both themes and responsive layouts.

## Commands

- Install: `npm ci`
- Develop: `npm run dev`
- Lint: `npm run lint`
- Format: `npm run format:check`
- Types: `npm run typecheck`
- Tests: `npm test`
- E2E: `npm run test:e2e`
- Build: `npm run build`

## Execution

- Inspect relevant implementation before editing.
- Execute directly; delegate only independent tasks.
- Activate only relevant skills.
- Run affected checks and report unresolved issues.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
