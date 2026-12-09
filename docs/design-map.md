# Reference design to application map

The ZIP is a visual and interaction reference. Its records are fixtures and remain isolated from authenticated routes. The application pages below render backend data and retain only actions supported by the checked backend contract.

| ZIP screen | Application route | Implementation |
| --- | --- | --- |
| `landing.html` | `/` | `src/app/page.tsx`, shared public landing styles and theme toggle |
| `login.html` | `/login` | `src/features/identity/login-form.tsx`; real browser session login and a link to the isolated sample workspace |
| `index.html` | `/dashboard/projects` | `src/features/workspace/project-directory.tsx`; searchable authorized project directory |
| `overview.html` | `/dashboard/projects/[projectId]` | `src/features/workspace/project-overview.tsx`; project context, repositories, visible workflow runs, resources and recent resource activity |
| `repositories.html` | `/dashboard/projects/[projectId]/repositories` | `src/features/workspace/project-area.tsx`; searchable repository list and connector route |
| `repository.html` | `/dashboard/projects/[projectId]/repositories/[repositoryId]` | `src/features/workspace/repository-detail.tsx`; keyboard accessible Workflows and Repository access tabs |
| `delivery.html` | `/dashboard/projects/[projectId]/delivery` | `src/features/workspace/project-area.tsx`; repository-scoped Workflows, Workflow runs and Deployments tabs |
| `run.html` | `/dashboard/projects/[projectId]/delivery/[repositoryId]/runs/[runId]` | `src/features/workspace/workflow-run-detail.tsx`; provider status, bounded refresh, logs and allowed run actions |
| `resources.html` | `/dashboard/projects/[projectId]/resources` | `src/features/resources/page.tsx`; catalog-backed request form, lifecycle cards, operation status and explicit credential retrieval |
| `resource.html` | `/dashboard/projects/[projectId]/resources/[resourceId]` | `src/features/resources/detail.tsx`; configuration, current operation snapshot/stream state, and link to lifecycle controls |
| `activity.html` | `/dashboard/projects/[projectId]/activity` | `src/features/activity/page.tsx`; searchable project resource-operation history with cursor loading |
| `integrations.html` | `/dashboard/projects/[projectId]/integrations` | `src/features/workspace/project-area.tsx`; GitHub connection, repository discovery and connect/disconnect |
| `settings.html` | `/dashboard/projects/[projectId]/settings` | `src/features/workspace/project-settings.tsx`; General, Environments and Members tabs |
| `account.html` | `/dashboard/account` | `src/features/identity/account-page.tsx`, `account-cards.tsx` and `administration.tsx`; Profile, Sessions, API tokens and Security history tabs |

The responsive workspace shell, navigation, shared surfaces, typography, tabs, buttons, tables, status treatments, focus styles and theme tokens live in `src/app/globals.css`. Shared shell and theme icons live in `src/features/workspace/icon.tsx` and `shell.tsx`.

`/preview` contains separately authored fictional data for unauthenticated visual exploration. It is not the implementation source for signed-in screens and does not issue application API mutations.
