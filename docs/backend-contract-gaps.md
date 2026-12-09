# Backend contract gaps affecting frontend permissions and operation recovery

The frontend was compared with the checked out `../Devops-Hub` API schemas and OPA delivery policy on 2026-12-09.

## Effective repository permissions

The API's `RepositoryView` currently returns repository metadata only. The delivery OPA policy allows project administrators and repository editors to dispatch, retry, and cancel workflows; viewers are read-only. The browser does not receive the authenticated user's effective repository role or capabilities. The repository member-list API is administrator-only, so the frontend must not query it to infer a developer's role.

The frontend now honors operation-specific `RepositoryView.capabilities` when present and falls back to project-admin access when it is absent. The checked out backend does not return the field yet, so editor actions remain unavailable in the UI until the backend contract is extended. The API remains the enforcement boundary.

Smallest useful extension: add a `capabilities` object to the authenticated `RepositoryView` response (for both repository list and detail), calculated from the same authorization facts used by OPA:

```json
{
  "capabilities": {
    "role": "editor",
    "can_read": true,
    "can_dispatch_workflows": true,
    "can_retry_workflows": true,
    "can_cancel_workflows": true
  }
}
```

`role` should be `admin`, `editor`, `viewer`, or `null` for a caller who can see repository metadata without a repository role. Capability booleans should be authoritative and operation-specific. Users who cannot read the repository continue to receive the backend's existing forbidden response. This requires no new route and does not change OPA enforcement.

## Project activity feed and operation discovery

The checked out backend defines no project activity route or response schema, even though the previous frontend called `GET /projects/{project_id}/activity`. Those requests returned a not-found response and could not safely support the feed or operation recovery. The frontend now renders an explicit unavailable state and no longer sends that request.

Resource mutations return `AcceptedWork` with operation IDs and status/event URLs. The operation API supports `GET /operations/{id}` and `GET /operations/{id}/events`, but there is no project-scoped endpoint to enumerate pending/running operations and `ResourceView` has no active operation reference. The frontend can track IDs returned by mutations while the resource page remains mounted, but cannot recover an operation after navigation or browser refresh.

Smallest extension: add an authorized, project-scoped, paginated endpoint such as `GET /projects/{project_id}/operations?status=pending,running`, returning operation snapshots plus their `status_url` and `events_url`. Apply the same resource/project access checks as the existing operation endpoints. Until then, the frontend tracks IDs returned by mutations in the active page session only.

## Frontend validation coverage

The frontend CI checks formatting, lint, types, API client behavior, browser preview isolation and theme switching, rejected and successful mock login, switching between mocked projects, and editor/viewer controls using a mocked capabilities response. These are browser-level fixtures, not a live-backend integration suite. The checked out backend still omits capabilities, so actual editor access depends on its contract change. Resource provisioning/renewal/deletion, SSE navigation recovery and authorization revocation still need additional authenticated integration fixtures; operation recovery also depends on the discovery contract above.
