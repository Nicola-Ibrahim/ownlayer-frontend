# Deployment boundary

## Implemented request path

```mermaid
flowchart LR
  Browser[Browser] -->|HTTPS and same-origin requests| Runtime[Next.js standalone Node.js runtime]
  Runtime -->|Server-side BACKEND_URL proxy| API[FastAPI backend]
  API -->|Owned server-side integrations| Providers[GitHub and infrastructure providers]
  API --> State[Backend-owned identity, project and operation state]
```

Next.js is configured with `output: "standalone"`, and the Dockerfile defines a Node.js server runtime. However, that Dockerfile copies source from a `frontend/` subdirectory while this checkout is the frontend repository root; its image build is not verified for this repository layout. The proxy uses server-side `BACKEND_URL` and forwards browser session cookies to FastAPI. The frontend and backend are separate repositories. This repository does not establish a production hosting provider or production network topology.

## Production hosting direction (proposed)

```mermaid
flowchart LR
  User[Browser] --> Edge[HTTPS ingress or load balancer]
  Edge --> Next[Next.js standalone runtime]
  Next --> Proxy[Server-side /api/v1 proxy]
  Proxy --> FastAPI[FastAPI backend boundary]
  FastAPI --> Owned[Backend-owned identity, authorization, workers and integrations]
```

This diagram shows the intended separation only. A production ingress, runtime platform, network path, scaling policy and secrets configuration must be selected and documented by the deployment owner. Do not treat static hosting as equivalent: the dynamic proxy and session-aware server runtime must remain available.
