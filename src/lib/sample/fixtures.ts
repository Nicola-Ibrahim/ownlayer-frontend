import type { BrowserPrincipal, Environment, Organization, Project } from "@/lib/api/contracts";
import type { OrganizationMember } from "@/lib/api/identity";

export const SAMPLE_MODE_KEY = "ownlayer-sample-workspace";
export const SAMPLE_ORGANIZATION_ID = "sample-org";
export const SAMPLE_PROJECT_ID = "sample-project";
export const SAMPLE_REPOSITORY_ID = "11111111-1111-4111-8111-111111111111";
export const SAMPLE_USER_ID = "sample-user";
export const SAMPLE_RESOURCE_ID = "728f12ca-0000-4000-8000-000000000001";
export const sampleOrganizationMembers: OrganizationMember[] = [
  { user_id: SAMPLE_USER_ID, role: "owner" },
  { user_id: "sample-user-maya", role: "member" },
];
export const sampleHostingPreview = {
  repository: "studio-north/atlas-api",
  pullRequestNumber: 18,
  commit: "2f09b31",
  artifactDigest: "sha256:7f01…c942",
  release: "v1.2.0",
};

export const sampleOrganization: Organization = {
  organization_id: SAMPLE_ORGANIZATION_ID,
  name: "Studio North",
  role: "owner",
  max_projects: null,
  max_members: null,
};

export const sampleEnvironments: Environment[] = [
  {
    id: "sample-development",
    name: "development",
    lifetime: "persistent",
    maximum_lifetime_seconds: null,
    customer_server_id: "sample-server",
    domain: "dev.atlas.example.com",
  },
  {
    id: "sample-production",
    name: "production",
    lifetime: "persistent",
    maximum_lifetime_seconds: null,
    customer_server_id: "sample-server",
    domain: "api.atlas.example.com",
  },
  {
    id: "sample-preview",
    name: "pr-128",
    lifetime: "ephemeral",
    maximum_lifetime_seconds: 86400,
    customer_server_id: null,
    domain: "pr-128.preview.example.com",
  },
];

export const sampleProject: Project = {
  project_id: SAMPLE_PROJECT_ID,
  organization_id: SAMPLE_ORGANIZATION_ID,
  name: "Atlas API",
  environments: sampleEnvironments,
};

export const sampleOrbitProject: Project = {
  project_id: "sample-orbit-web",
  organization_id: SAMPLE_ORGANIZATION_ID,
  name: "Orbit Web",
  environments: [
    {
      id: "sample-orbit-staging",
      name: "staging",
      lifetime: "persistent",
      maximum_lifetime_seconds: null,
      customer_server_id: "sample-server",
      domain: "staging.orbit.example.com",
    },
    {
      id: "sample-orbit-production",
      name: "production",
      lifetime: "persistent",
      maximum_lifetime_seconds: null,
      customer_server_id: "sample-server",
      domain: "orbit.example.com",
    },
  ],
};

export const sampleRelayProject: Project = {
  project_id: "sample-relay-worker",
  organization_id: SAMPLE_ORGANIZATION_ID,
  name: "Relay Worker",
  environments: [],
};

export const samplePrincipal: BrowserPrincipal = {
  user_id: SAMPLE_USER_ID,
  session_id: "sample-session",
  user_name: "nicolai",
  display_name: "Nicolai Ibrahim",
  role: "owner",
  scopes: [],
  memberships: [
    { project_id: SAMPLE_PROJECT_ID, project_name: sampleProject.name, role: "admin" },
    { project_id: sampleOrbitProject.project_id, project_name: sampleOrbitProject.name, role: "developer" },
    { project_id: sampleRelayProject.project_id, project_name: sampleRelayProject.name, role: "admin" },
  ],
};

export const sampleProjects = [sampleProject, sampleOrbitProject, sampleRelayProject];

export const now = "2026-06-15T10:30:00.000Z";
export const sampleLeaseExpiresAt = new Date(Date.now() + 3 * 60 * 60 * 1000 + 12 * 60 * 1000).toISOString();
export const sampleResourceCreatedAt = new Date(
  Date.parse(sampleLeaseExpiresAt) - 4 * 60 * 60 * 1000,
).toISOString();
export const sampleResource = {
  id: SAMPLE_RESOURCE_ID,
  project_id: SAMPLE_PROJECT_ID,
  owner_id: SAMPLE_USER_ID,
  environment_id: "sample-development",
  display_name: "atlas-integration-test-db",
  template_id: "postgresql",
  target_id: "sample-server",
  size_id: "small",
  desired_state: "running",
  status: "ready",
  revision: 1,
  created_at: sampleResourceCreatedAt,
  expires_at: sampleLeaseExpiresAt,
};
export const sampleProvisioningResource = {
  ...sampleResource,
  id: "728f12ca-0000-4000-8000-000000000002",
  display_name: "atlas-preview-db",
  desired_state: "running",
  status: "provisioning",
};
export const sampleCleanupFailedResource = {
  ...sampleResource,
  id: "728f12ca-0000-4000-8000-000000000003",
  display_name: "atlas-failed-cleanup-db",
  desired_state: "deleted",
  status: "cleanup_failed",
  failure_code: "CLEANUP_TIMEOUT",
};
export const sampleDeletingResource = {
  ...sampleResource,
  id: "728f12ca-0000-4000-8000-000000000004",
  display_name: "atlas-expiring-preview-db",
  desired_state: "deleted",
  status: "deleting",
};
export const sampleResources = [
  sampleResource,
  sampleProvisioningResource,
  sampleCleanupFailedResource,
  sampleDeletingResource,
];
export const repository = {
  id: SAMPLE_REPOSITORY_ID,
  project_id: SAMPLE_PROJECT_ID,
  connector_id: "sample-github",
  provider_repository_id: "repo-128",
  slug: "studio-north/atlas-api",
  web_url: "https://github.com/studio-north/atlas-api",
  default_branch: "main",
  provider: "github",
  connected: true,
  capabilities: {
    role: "admin",
    can_read: true,
    can_dispatch_workflows: true,
    can_retry_workflows: true,
    can_cancel_workflows: true,
  },
};
export const repositoryWeb = {
  ...repository,
  id: "22222222-2222-4222-8222-222222222222",
  provider_repository_id: "repo-atlas-web",
  slug: "studio-north/atlas-web",
  web_url: "https://github.com/studio-north/atlas-web",
  capabilities: {
    ...repository.capabilities,
    can_read: false,
  },
};
export const sampleSourcePreparation = {
  preparation_id: "sample-source-preparation",
  project_id: SAMPLE_PROJECT_ID,
  repository_id: SAMPLE_REPOSITORY_ID,
  requested_ref: "main",
  status: "succeeded",
  generation: 1,
  attempts: 1,
  created_at: now,
  completed_at: now,
  failure_code: null,
  inspection: {
    commit_sha: "2f09b31ad870e3e5a914622b62b12a21c942d050",
    archive_sha256: "f1e4d7b6f91c9d4f70d6b38d2a74ddc8a772c9b31c9e2c2d4d74bc11f8901a21",
    expanded_size_bytes: 2488320,
    application_type: "FastAPI",
    detected_frameworks: ["FastAPI"],
    dockerfile_paths: ["Dockerfile"],
    dependency_manifest_paths: ["pyproject.toml"],
    ci_workflow_paths: [".github/workflows/test.yml"],
    deployment_configuration_paths: ["compose.yaml"],
    warnings: [],
    path_lists_truncated: false,
    manifest_scan_limited: false,
    application_module: "app.main:app",
    dependency_manifest_path: "pyproject.toml",
  },
  application_module: "app.main:app",
  dependency_manifest_path: "pyproject.toml",
};
export const service = {
  service_id: "sample-atlas-api",
  project_id: SAMPLE_PROJECT_ID,
  source_repository_id: SAMPLE_REPOSITORY_ID,
  configuration_revision: 3,
  specification: {
    service_name: "atlas-api",
    dockerfile: "Dockerfile",
    build_context: ".",
    port: 8000,
    health_check: { path: "/health", timeout_seconds: 5 },
    resources: { cpu_millis: 500, memory_bytes: 536870912 },
    dependencies: [{ kind: "postgres", version: "16" }],
    environment: [],
    preview_enabled: true,
    preview_lifetime_hours: 24,
    target_id: null,
  },
  active_releases: [
    {
      environment_id: "sample-development",
      deployment_id: "OP-1042",
      activated_at: now,
    },
  ],
};
export const server = {
  server_id: "sample-server",
  organization_id: SAMPLE_ORGANIZATION_ID,
  name: "Development VPS",
  hostname: "dev-vps.example.com",
  port: 22,
  username: "ownlayer-admin",
  host_key_fingerprint: "SHA256:sampleOnly",
  status: "verified",
  version: 2,
  created_at: "2026-06-01T10:00:00.000Z",
  verified_at: now,
  inspection: {
    address: "vps-01.example.net",
    operating_system: "linux",
    distribution: "Ubuntu",
    os_version: "24.04",
    architecture: "x86_64",
    cpu_count: 4,
    memory_bytes: 8589934592,
    available_storage_bytes: 107374182400,
    docker_version: "27.5.1",
  },
};
export const pendingServer = {
  server_id: "sample-production-server",
  organization_id: SAMPLE_ORGANIZATION_ID,
  name: "Production VPS",
  hostname: "prod-vps.example.com",
  port: 22,
  username: "ownlayer-admin",
  host_key_fingerprint: "SHA256:pendingSampleOnly",
  status: "pending_verification",
  version: 1,
  created_at: "2026-06-15T10:20:00.000Z",
  verified_at: null,
  inspection: null,
};
export const builds = [
  {
    id: "sample-build-42",
    project_id: SAMPLE_PROJECT_ID,
    repository_id: SAMPLE_REPOSITORY_ID,
    source_commit_sha: "2f09b31d67abf2519f43a8e41c302a321fb713de",
    status: "succeeded",
    execution_strategy: "customer_github_actions",
    external_workflow_run_id: "84201923",
    external_cancellation_pending: false,
    generation: 1,
    attempts: 1,
    created_at: now,
    started_at: now,
    completed_at: now,
    failure_code: null,
    artifact_digest: "sha256:4f20ab63e7f1",
    service_id: "sample-atlas-api",
    service_configuration_revision: 3,
  },
];
export const managedDeployments = [
  {
    id: "OP-1042",
    project_id: SAMPLE_PROJECT_ID,
    repository_id: SAMPLE_REPOSITORY_ID,
    environment_id: "sample-development",
    build_id: "sample-build-42",
    source_commit_sha: "2f09b31d67abf2519f43a8e41c302a321fb713de",
    status: "ready",
    generation: 1,
    attempts: 1,
    created_at: now,
    started_at: now,
    ready_at: now,
    completed_at: now,
    endpoint: "https://dev.atlas.example.com",
    failure_code: null,
  },
  {
    id: "sample-deploy-prod-requested",
    project_id: SAMPLE_PROJECT_ID,
    repository_id: SAMPLE_REPOSITORY_ID,
    environment_id: "sample-production",
    build_id: "sample-build-42",
    source_commit_sha: "2f09b31d67abf2519f43a8e41c302a321fb713de",
    status: "requested",
    generation: 1,
    attempts: 0,
    created_at: "2026-06-15T10:28:00.000Z",
    started_at: null,
    ready_at: null,
    completed_at: null,
    endpoint: null,
    failure_code: null,
  },
  {
    id: "sample-deploy-prod-running",
    project_id: SAMPLE_PROJECT_ID,
    repository_id: SAMPLE_REPOSITORY_ID,
    environment_id: "sample-production",
    build_id: "sample-build-42",
    source_commit_sha: "2f09b31d67abf2519f43a8e41c302a321fb713de",
    status: "deploying",
    generation: 1,
    attempts: 1,
    created_at: "2026-06-15T10:29:00.000Z",
    started_at: "2026-06-15T10:29:01.000Z",
    ready_at: null,
    completed_at: null,
    endpoint: null,
    failure_code: null,
  },
];
export const workflows = [
  {
    id: "sample-workflow-build",
    name: "Build and test",
    path: ".github/workflows/build.yml",
    state: "active",
    html_url: "https://github.com/studio-north/atlas-api/actions",
  },
];
export const workflowRuns = [
  {
    id: "sample-run-1042",
    workflow_id: "sample-workflow-build",
    workflow_name: "Build and test",
    status: "completed",
    conclusion: "success",
    event: "push",
    branch: "main",
    commit_sha: "2f09b31d67abf2519f43a8e41c302a321fb713de",
    web_url: "https://github.com/studio-north/atlas-api/actions",
    created_at: "2026-06-15T10:29:30.000Z",
    updated_at: "2026-06-15T10:29:30.000Z",
  },
];
export const deployments = [
  {
    id: "sample-provider-deploy-7",
    environment: "production",
    state: "success",
    ref: "main",
    commit_sha: "2f09b31d67abf2519f43a8e41c302a321fb713de",
    web_url: "https://github.com/studio-north/atlas-api/deployments",
    created_at: now,
    updated_at: now,
  },
];
