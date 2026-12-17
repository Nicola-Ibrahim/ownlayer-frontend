import type { BrowserPrincipal, Environment, Organization, Project } from "@/lib/api/contracts";

export const SAMPLE_MODE_KEY = "ownlayer-sample-workspace";
export const SAMPLE_ORGANIZATION_ID = "sample-org";
export const SAMPLE_PROJECT_ID = "sample-project";
export const SAMPLE_REPOSITORY_ID = "11111111-1111-4111-8111-111111111111";
export const SAMPLE_USER_ID = "sample-user";
export const SAMPLE_RESOURCE_ID = "728f12ca-0000-4000-8000-000000000001";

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

const sampleOrbitProject: Project = {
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

const sampleRelayProject: Project = {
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

const now = "2026-06-15T10:30:00.000Z";
const sampleLeaseExpiresAt = new Date(Date.now() + 3 * 60 * 60 * 1000 + 12 * 60 * 1000).toISOString();
const sampleResourceCreatedAt = new Date(Date.parse(sampleLeaseExpiresAt) - 4 * 60 * 60 * 1000).toISOString();
const sampleResource = {
  id: SAMPLE_RESOURCE_ID,
  project_id: SAMPLE_PROJECT_ID,
  owner_id: SAMPLE_USER_ID,
  environment_id: "sample-development",
  display_name: "atlas-integration-test-db",
  template_id: "postgresql",
  target_id: "sample-server",
  size_id: "small",
  desired_state: "ready",
  status: "ready",
  revision: 1,
  created_at: sampleResourceCreatedAt,
  expires_at: sampleLeaseExpiresAt,
};
const sampleProvisioningResource = {
  ...sampleResource,
  id: "728f12ca-0000-4000-8000-000000000002",
  display_name: "atlas-preview-db",
  desired_state: "ready",
  status: "provisioning",
};
const sampleCleanupFailedResource = {
  ...sampleResource,
  id: "728f12ca-0000-4000-8000-000000000003",
  display_name: "atlas-failed-cleanup-db",
  desired_state: "deleted",
  status: "cleanup_failed",
  failure_code: "CLEANUP_TIMEOUT",
};
const sampleDeletingResource = {
  ...sampleResource,
  id: "728f12ca-0000-4000-8000-000000000004",
  display_name: "atlas-expiring-preview-db",
  desired_state: "deleted",
  status: "deleting",
};
const sampleResources = [
  sampleResource,
  sampleProvisioningResource,
  sampleCleanupFailedResource,
  sampleDeletingResource,
];
const repository = {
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
const repositoryWeb = {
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
const sampleSourcePreparation = {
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
const service = {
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
const server = {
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
const pendingServer = {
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
const builds = [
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
const managedDeployments = [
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
const workflows = [
  {
    id: "sample-workflow-build",
    name: "Build and test",
    path: ".github/workflows/build.yml",
    state: "active",
    html_url: "https://github.com/studio-north/atlas-api/actions",
  },
];
const workflowRuns = [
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
const deployments = [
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

export function isSampleWorkspaceEnabled() {
  return (
    process.env.NODE_ENV === "development" &&
    typeof window !== "undefined" &&
    (new URLSearchParams(window.location.search).get("sample") === "1" ||
      window.sessionStorage.getItem(SAMPLE_MODE_KEY) === "enabled")
  );
}

export function getSampleApiResponse(path: string, init: RequestInit = {}) {
  const cleanPath = path.split("?")[0].replace(/^\//, "");
  const method = (init.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD")
    throw new Error("Sample workspace is read-only. This action was not sent to the backend.");

  if (cleanPath === "me/browser")
    return { principal: { user_id: SAMPLE_USER_ID, session_id: "sample-session" } };
  if (cleanPath === "me/browser/csrf")
    return { principal: { user_id: SAMPLE_USER_ID, session_id: "sample-session" } };
  if (cleanPath === "me/profile")
    return { user_id: SAMPLE_USER_ID, username: "nicolai", display_name: "Nicolai Ibrahim" };
  if (cleanPath === "me/sessions") return { items: [], next_cursor: null };
  if (cleanPath === "operations/OP-1042")
    return {
      id: "OP-1042",
      resource_id: SAMPLE_RESOURCE_ID,
      action: "provision",
      status: "succeeded",
      attempts: 1,
      next_attempt_at: now,
      error_code: null,
    };
  if (cleanPath.startsWith("operations/OP-SAMPLE-")) {
    const sampleOperation = cleanPath.split("/").at(-1);
    const resourceByOperation: Record<string, (typeof sampleResources)[number]> = {
      "OP-SAMPLE-PROVISIONING": sampleProvisioningResource,
      "OP-SAMPLE-CLEANUP-FAILED": sampleCleanupFailedResource,
      "OP-SAMPLE-DELETING": sampleDeletingResource,
    };
    const resource = sampleOperation ? resourceByOperation[sampleOperation] : undefined;
    if (resource)
      return {
        id: sampleOperation,
        resource_id: resource.id,
        action: resource === sampleProvisioningResource ? "provision" : "delete",
        status:
          resource === sampleProvisioningResource
            ? "running"
            : resource === sampleCleanupFailedResource
              ? "failed"
              : "running",
        attempts: resource === sampleCleanupFailedResource ? 3 : 1,
        next_attempt_at: now,
        error_code: resource === sampleCleanupFailedResource ? "CLEANUP_TIMEOUT" : null,
      };
  }
  if (cleanPath === "organizations") return [sampleOrganization];
  if (cleanPath === "projects") return sampleProjects;
  if (cleanPath.endsWith("/members"))
    return [
      { user_id: SAMPLE_USER_ID, username: "nicolai", role: "admin", is_active: true },
      { user_id: "sample-user-maya", username: "maya.chen", role: "developer", is_active: true },
    ];
  if (cleanPath.startsWith("projects/")) {
    const project = sampleProjects.find((item) => item.project_id === cleanPath.slice("projects/".length));
    if (project) return project;
  }
  if (cleanPath.endsWith("/repositories"))
    return cleanPath.includes(SAMPLE_PROJECT_ID) ? [repository, repositoryWeb] : [];
  if (cleanPath.includes("/repositories/") && cleanPath.endsWith("/members"))
    return [
      { user_id: "sample-user-maya", role: "editor" },
      { user_id: "sample-user-alex", role: "viewer" },
    ];
  if (/^projects\/[^/]+\/repositories\/[^/]+$/.test(cleanPath))
    return cleanPath.includes(SAMPLE_PROJECT_ID)
      ? cleanPath.endsWith(repositoryWeb.id)
        ? repositoryWeb
        : repository
      : [];
  if (cleanPath.endsWith("/services")) return cleanPath.includes(SAMPLE_PROJECT_ID) ? [service] : [];
  if (cleanPath.endsWith("/servers")) return [server, pendingServer];
  if (cleanPath.endsWith("/sample-production-server/verification"))
    throw new Error("No verification attempt has been requested for this sample server");
  if (cleanPath.endsWith("/verification") || cleanPath.endsWith("/configuration"))
    return {
      operation_id: "sample-server-operation",
      organization_id: SAMPLE_ORGANIZATION_ID,
      server_id: "sample-server",
      status: "succeeded",
      attempts: 1,
      created_at: now,
      completed_at: now,
      error_code: null,
    };
  if (cleanPath.endsWith("/connectors"))
    return [
      {
        id: "sample-github",
        project_id: SAMPLE_PROJECT_ID,
        provider: "github",
        account: "studio-north",
        connected_by: "nicolai",
        connected_at: now,
        connected: true,
      },
    ];
  if (cleanPath.endsWith("/connectors/sample-github/repositories/available"))
    return [
      {
        provider_repository_id: "repo-infra-tooling",
        slug: "studio-north/infra-tooling",
        web_url: "https://github.com/studio-north/infra-tooling",
        private: true,
        default_branch: "main",
      },
      {
        provider_repository_id: "repo-docs-site",
        slug: "studio-north/docs-site",
        web_url: "https://github.com/studio-north/docs-site",
        private: false,
        default_branch: "main",
      },
    ];
  if (cleanPath.endsWith("/workflows")) return workflows;
  const repositoryDeliveryPath = cleanPath.match(
    /^projects\/[^/]+\/repositories\/([^/]+)\/(workflow-runs|managed-deployments)$/,
  );
  if (repositoryDeliveryPath) {
    const repositoryId = decodeURIComponent(repositoryDeliveryPath[1]);
    if (repositoryId !== SAMPLE_REPOSITORY_ID) return [];
    return repositoryDeliveryPath[2] === "workflow-runs" ? workflowRuns : managedDeployments;
  }
  if (cleanPath.endsWith("/deployments")) return deployments;
  if (cleanPath.endsWith("/builds")) return builds;
  if (cleanPath.includes("/managed-deployments/") && cleanPath.endsWith("/logs"))
    return {
      deployment_id: cleanPath.split("/").at(-2) ?? "OP-1042",
      generation: 1,
      content: [
        "14:32:08 Checking Docker Compose prerequisites",
        "14:32:09 Host fingerprint verified",
        "14:32:22 Private PostgreSQL network configured",
        "14:32:40 Development health check passed",
      ].join("\n"),
    };
  if (cleanPath.endsWith("/onboarding"))
    return {
      project_id: SAMPLE_PROJECT_ID,
      stage: "draft",
      revision: 1,
      source_preparation_id: sampleSourcePreparation.preparation_id,
      source_commit_sha: sampleSourcePreparation.inspection.commit_sha,
      blueprint_id: "sample-blueprint",
      blueprint_version: "1",
      service_id: null,
      development_environment_id: "sample-development",
      production_environment_id: "sample-production",
      development_server_id: "sample-server",
      production_server_id: "sample-production-server",
      development_domain: "dev.atlas.example.com",
      production_domain: "api.atlas.example.com",
      configuration_pull_request_number: null,
      configuration_branch: null,
    };
  if (cleanPath.endsWith(`/source-preparations/${sampleSourcePreparation.preparation_id}`))
    return sampleSourcePreparation;
  if (cleanPath.endsWith("/hosting-blueprints"))
    return [
      {
        id: "sample-blueprint",
        version: 1,
        name: "Single VPS · Docker Compose",
        description: "Customer-owned VPS with HTTPS reverse proxy and PostgreSQL.",
      },
    ];
  if (cleanPath.endsWith("/catalog"))
    return {
      templates: [
        {
          template_id: "postgresql",
          version: "16",
          target_id: "sample-server",
          size: {
            id: "small",
            cpu_millis: 250,
            memory_bytes: 536870912,
            storage_bytes: 10737418240,
            storage_enforcement: "soft",
          },
          max_lifetime_seconds: 604800,
          requestable: true,
        },
      ],
    };
  if (cleanPath.endsWith("/terraform-stacks"))
    return {
      items: [
        {
          stack_id: "sample-stack",
          organization_id: SAMPLE_ORGANIZATION_ID,
          connection_id: "sample-aws-connection",
          name: "Atlas staging infrastructure",
          blueprint: "ownlayer-vps-postgres",
          blueprint_version: "1",
          status: "ready",
          revision: 3,
          version: 3,
          created_at: now,
          updated_at: now,
        },
      ],
    };
  if (cleanPath.endsWith("/runs")) return { items: [] };
  if (cleanPath.endsWith("/resources"))
    return {
      items: sampleResources,
      next_cursor: null,
    };
  if (cleanPath.includes("/resources/") || /^resources\/[^/]+$/.test(cleanPath)) {
    const resourceId = cleanPath.split("/").at(-1);
    return sampleResources.find((resource) => resource.id === resourceId) ?? sampleResource;
  }
  if (cleanPath.startsWith("projects/") || cleanPath.startsWith("organizations/")) return [];
  return [];
}
