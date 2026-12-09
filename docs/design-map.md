# Reference design to application map

The ZIP is a visual and interaction reference. Its records are fixtures and remain isolated from authenticated routes. The application pages below render backend data and retain only actions supported by the checked backend contract.

| ZIP screen | Application route | Implementation |
| --- | --- | --- |
| `landing.html` | `/` | `src/app/page.tsx`, shared public landing styles and theme toggle |
| `login.html` | `/login` | `src/features/identity/login-form.tsx`; real browser session login and a link to the isolated sample workspace |
| `index.html` | `/dashboard/projects` | `src/features/workspace/project-directory.tsx`; searchable authorized project directory |
| `overview.html` | `/dashboard/projects/[projectId]` | `src/features/workspace/project-overview.tsx`; project context, repositories, visible workflow runs, resources and recent resource activity |
| `repositories.html` | `/dashboard/projects/[projectId]/repositories` | `src/app/dashboard/projects/[projectId]/repositories/_components/repository-list.tsx`; searchable repository list and connector route |
| `repository.html` | `/dashboard/projects/[projectId]/repositories/[repositoryId]` | `src/features/workspace/repository-detail.tsx`; keyboard accessible Workflows and Repository access tabs |
| `delivery.html` | `/dashboard/projects/[projectId]/delivery` | `src/app/dashboard/projects/[projectId]/delivery/_components/delivery-dashboard.tsx`; repository-scoped Workflows, Workflow runs and Deployments tabs |
| `run.html` | `/dashboard/projects/[projectId]/delivery/[repositoryId]/runs/[runId]` | `src/features/workspace/workflow-run-detail.tsx`; provider status, bounded refresh, logs and allowed run actions |
| `resources.html` | `/dashboard/projects/[projectId]/resources` | `src/app/dashboard/projects/[projectId]/resources/_components/page.tsx`; catalog-backed request form, lifecycle cards, per-operation stream progress and explicit credential retrieval |
| `resource.html` | `/dashboard/projects/[projectId]/resources/[resourceId]` | `src/app/dashboard/projects/[projectId]/resources/_components/detail.tsx`; configuration, operation snapshots, owner/admin lifecycle actions and explicit credential dialog |
| Deployment detail | `/dashboard/projects/[projectId]/delivery/[repositoryId]/deployments/[deploymentId]` | `src/app/dashboard/projects/[projectId]/delivery/[repositoryId]/deployments/[deploymentId]/page.tsx`; loads the verified deployment detail endpoint |
| `activity.html` | `/dashboard/projects/[projectId]/activity` | `src/features/activity/page.tsx`; searchable project resource-operation history with cursor loading |
| `integrations.html` | `/dashboard/projects/[projectId]/integrations` | `src/app/dashboard/projects/[projectId]/integrations/_components/integration-manager.tsx`; GitHub connection, repository discovery and connect/disconnect |
| `settings.html` | `/dashboard/projects/[projectId]/settings` | `src/features/workspace/project-settings.tsx`; General, Environments and Members tabs |
| `account.html` | `/dashboard/account` | `src/features/identity/account-page.tsx`, `account-cards.tsx` and `administration.tsx`; Profile, Sessions, API tokens and Security history tabs |

The responsive workspace shell, navigation, shared surfaces, typography, tabs, buttons, tables, status treatments, focus styles and theme tokens live in `src/app/globals.css`. Route-specific styles for repository, integrations and delivery pages use colocated CSS Modules; resource form styles stay with the resource route components. `src/providers/theme-provider.tsx` owns dark/light state for authenticated pages and the preview. The project route boundary in `src/app/dashboard/projects/[projectId]/_components/project-access.tsx` waits for session project selection and checks that access remains valid.

`/preview` contains separately authored fictional data for unauthenticated visual exploration. It is not the implementation source for signed-in screens and does not issue application API mutations.
