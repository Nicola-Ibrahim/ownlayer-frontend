# Frontend architecture

## Components and system boundary

```mermaid
flowchart LR
  Browser[Browser]
  subgraph Next[Next.js application]
    Router[App Router and layouts]
    Routes[Route-owned Server and Client Components]
    Shared[Shared layout and UI components]
    State[Theme and workspace providers]
    APIClient[Typed API client and SSE transport]
    Proxy[Node.js same-origin API proxy]
    Router --> Routes
    Routes --> Shared
    Routes --> State
    Routes --> APIClient
    APIClient --> Proxy
  end
  Backend[FastAPI backend]
  External[GitHub and infrastructure providers]
  Browser --> Router
  Proxy --> Backend
  Backend --> External
```

The frontend owns presentation, browser navigation and request transport. The backend owns identity validation, authorization, project state, asynchronous work and provider integrations. Browser API calls go through `src/app/api/v1/[...path]/route.ts`; backend credentials and `BACKEND_URL` remain server-side.

## App Router hierarchy

```mermaid
flowchart TD
  Root[Root layout: theme and global styles]
  Root --> Public[Public routes: /]
  Root --> Auth[Authentication: /login and /accept-invitation]
  Root --> Dashboard[Dashboard layout: workspace provider and shell]
  Dashboard --> Directory[Projects: /dashboard/projects]
  Dashboard --> Create[Create project: /dashboard/projects/new]
  Dashboard --> Account[Account: /dashboard/account]
  Dashboard --> Project[Project layout: /dashboard/projects/projectId]
  Project --> Overview[Overview]
  Project --> Integrations[Integrations and repositories]
  Project --> Delivery[Delivery, runs and deployments]
  Project --> Operations[Environments, infrastructure, resources and services]
  Project --> Settings[Settings and activity]
```

The project layout checks the selected project before rendering its workspace. Route files compose route-owned components; project screens and their interaction logic live alongside the corresponding route under `_components/`. Existing redirect routes preserve prior URLs.

## UI ownership and workspace state

```mermaid
flowchart TB
  Provider[WorkspaceProvider: session, organizations, projects, selected project]
  Shell[WorkspaceShell]
  Sidebar[WorkspaceSidebar]
  Topbar[WorkspaceTopbar]
  Route[Active project route]
  Local[Route-owned forms, data views and operation state]
  UI[Shared components/ui primitives]
  Theme[ThemeProvider]
  Provider --> Shell
  Shell --> Sidebar
  Shell --> Topbar
  Shell --> Route
  Route --> Local
  Local --> UI
  Theme --> Shell
  Theme --> Route
```

Workspace state is shared by the dashboard shell and route content; operation-specific state remains with the route that started the operation. API generation and project checks prevent responses from a previous session or project being applied to the current view. Reusable controls live in `src/components/ui/`; shared navigation and shell components live in `src/components/layout/`.
