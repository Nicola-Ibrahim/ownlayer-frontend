# Backend contract gaps affecting frontend permissions and operation recovery

The frontend was compared with the checked out `../Devops-Hub` API schemas and OPA policies on 2026-12-16. The backend repository was inspected read-only; no backend changes were made.

## Organization members and invitations

The current backend supports organization member listing, inviting an existing active user by UUID, listing the signed-in user's pending invitations, and accepting an invitation. The frontend's Members & access screen uses these contracts, displays the organization role and member IDs, and gates invitation creation to organization owners and admins. Pending invitations can be accepted from this screen. The backend does not expose member names, email addresses, or account search, so the invite form asks for an existing account ID. Organization ownership transfer is supported by the API but is not exposed as an independent control in the current Figma member screen.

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

## Effective project permissions

`GET /me/browser` returns the user and session identifiers only. `GET /projects` identifies projects the caller can access, but does not include the caller's project role or operation capabilities. `GET /projects/{project_id}/members` is administrator-only, so it cannot be used to discover a non-admin's role. The frontend does not call that endpoint during project selection and does not infer project access from organization membership: organization members do not automatically receive project access. A user who creates a project is known to be its initial administrator from the successful create action, so the frontend remembers that role for the current session. After reload, role-specific controls are unavailable when the session does not contain an authoritative project membership. The backend remains authoritative if a request is attempted directly.

Smallest useful extension: return the authenticated caller's project role and operation-specific capabilities from `GET /projects` and `GET /projects/{project_id}`, calculated from the same authorization facts used by route policies. Include only controls the caller can perform, such as resource requests, project settings, source-control management and delivery actions. Until then, the frontend leaves project controls unavailable when it cannot identify the caller's project membership, while still honoring explicit repository capabilities returned by the backend.

## Source preparation discovery and runtime secrets

The backend exposes source preparation by creation and ID lookup, but no list or latest-preparation route. The repository page retains the latest preparation ID in the current browser session and the hosting form can also accept the ID directly; a different browser session cannot discover completed inspections. The service specification supports secret references, but there is no browser API to create or list those references. The service form therefore submits no environment values or secret references.

Smallest useful extensions: expose an authorized, repository-scoped source-preparation history/latest query, and add project-scoped secret creation/list metadata APIs that never return secret values after creation. Until then, source inspection IDs stay session-local and secret configuration is unavailable in the frontend.

## Project activity feed and operation discovery

The checked out backend defines no project activity route or response schema, even though the previous frontend called `GET /projects/{project_id}/activity`. Those requests returned a not-found response and could not safely support the feed or operation recovery. The frontend now renders an explicit unavailable state and no longer sends that request.

Resource mutations return `AcceptedWork` with operation IDs and a status URL; the event URL may be null. The operation API supports `GET /operations/{id}` and `GET /operations/{id}/events`, but there is no project-scoped endpoint to enumerate pending/running operations and `ResourceView` has no active operation reference. The frontend uses SSE when the backend supplies an event URL and polls the supported status route when it does not. It can track IDs returned by mutations while the resource page remains mounted, but cannot recover an operation after navigation or browser refresh.

Smallest extension: add an authorized, project-scoped, paginated endpoint such as `GET /projects/{project_id}/operations?status=pending,running`, returning operation snapshots plus their `status_url` and `events_url`. Apply the same resource/project access checks as the existing operation endpoints. Until then, the frontend tracks IDs returned by mutations in the active page session only.

## Hosting review and delivery identity

The hosting configuration status response includes pull-request state, branch, head commit, approvals and URL, but it does not include the set of generated configuration files. The frontend can link to the real pull request and show its current revision, but it cannot reproduce the proposed file list in the Figma review screen without inventing filenames. The delivery setup endpoint accepts numeric production reviewer account IDs; there is no supported endpoint to look up eligible GitHub reviewers by login or repository membership, so the UI must request numeric IDs and leave eligibility validation to the backend.

Smallest useful extensions: return the generated file paths with the configuration proposal/status (or provide a read-only proposal manifest), and expose an authorized reviewer discovery endpoint returning only eligible account IDs and display names. Until then, the frontend intentionally omits fabricated filenames and does not imply that a numeric reviewer ID has been validated before submission.

## Personal API tokens and security history

The checked out backend exposes profile reads/updates, password changes, and session listing/revocation. It does not expose `/me/tokens` or `/me/security-history`. The account page previously called those unsupported routes together with the profile route, so the resulting 404 prevented the profile from loading. The frontend now limits account management to the supported profile, password, and session operations. Add token and security-history interfaces only after the backend publishes their request/response contracts and routes.

## Optional AWS and Terraform infrastructure

The backend's customer AWS/Terraform routes are omitted unless `BACKEND_TERRAFORM_EXECUTION_ENABLED` is enabled for both the API and infrastructure worker. The frontend feature-detects the organization stack-list route and presents the AWS/Terraform controls only when that route is available. The feature supports customer-role verification, fixed-blueprint stack registration, plan summaries, exact-digest approval, explicit AWS-charge acknowledgement, and management disconnect without claiming resource destruction.

The backend has no read route for AWS connections. A connection created in the frontend can be used to register stacks in the current page session, but after a reload the frontend cannot rediscover a verified connection that has not yet been used by a stack. Add an authorized organization-scoped connection list/read route to make that step resumable. The backend's own infrastructure documentation also states that its optional Terraform path has not been validated against a live AWS account. Frontend browser fixtures use mocked responses and do not establish live cloud-provider behavior.

## Frontend validation coverage

The frontend CI checks formatting, lint, types, API client behavior, browser preview isolation and theme switching, rejected and successful mock login, mocked organization/project creation, GitHub authorization URL handling, repository discovery/association, project switching, profile/session behavior against the checked-out identity response schemas, optional Terraform feature gating and plan-review states, permissions, resource lease renewal, and operation status polling when an event URL is omitted. These are browser-level fixtures, not a live-backend integration suite. The checked out backend still omits project and repository capabilities, so role-specific access depends on contract extensions. Resource provisioning/deletion, SSE navigation recovery and authorization revocation still need additional authenticated integration fixtures; operation recovery also depends on the discovery contract above.
