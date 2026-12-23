# Ownlayer frontend

Ownlayer gives developers a browser workspace for connecting source repositories, configuring delivery and operating customer-owned infrastructure.

**Stack:** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4 and Node.js.

## Architecture

```mermaid
flowchart LR
  Browser[Browser] --> Web[Next.js App Router]
  Web --> UI[Route components and shared UI]
  Web --> Proxy[Same-origin API proxy]
  Proxy --> API[Ownlayer FastAPI backend]
  API --> Providers[GitHub and infrastructure providers]
```

The frontend repository is [ownlayer-frontend](https://github.com/Nicola-Ibrahim/ownlayer-frontend). The backend is maintained separately in [ownlayer-backend](https://github.com/Nicola-Ibrahim/ownlayer-backend).

## Local development

Requires Node.js 22+ and a reachable backend.

```bash
npm ci
BACKEND_URL=http://127.0.0.1:8000 npm run dev
```

Open <http://localhost:3000>. `BACKEND_URL` is server-side configuration. Set the backend's allowed browser origins for local requests.

## Validation

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run build
```

## Documentation

- [Architecture and routes](docs/architecture.md)
- [API integration and limitations](docs/api-integration.md)
- [Deployment boundary](docs/deployment.md)
- [Figma-to-route design map](docs/design-map.md)
- [Design system](DESIGN.md)
