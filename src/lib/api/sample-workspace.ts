import type { BrowserPrincipal, Environment, Organization, Project } from "@/lib/api/contracts";

export const SAMPLE_MODE_KEY = "ownlayer-sample-workspace";
export const SAMPLE_ORGANIZATION_ID = "sample-org";
export const SAMPLE_PROJECT_ID = "sample-project";
export const SAMPLE_REPOSITORY_ID = "sample-repository";
export const SAMPLE_USER_ID = "sample-user";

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

export const samplePrincipal: BrowserPrincipal = {
  user_id: SAMPLE_USER_ID,
  session_id: "sample-session",
  user_name: "nicolai",
  display_name: "Nicolai Ibrahim",
  role: "owner",
  scopes: [],
  memberships: [{ project_id: SAMPLE_PROJECT_ID, project_name: sampleProject.name, role: "admin" }],
};

export const sampleProjects = [sampleProject];

const now = "2026-06-15T10:30:00.000Z";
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
      deployment_id: "sample-deploy-dev",
      activated_at: now,
    },
  ],
};
const server = {
  server_id: "sample-server",
  organization_id: SAMPLE_ORGANIZATION_ID,
  name: "Development VPS",
  hostname: "vps-01.example.net",
  port: 22,
  username: "deploy",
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
const builds = [
  {
    id: "sample-build-42",
    project_id: SAMPLE_PROJECT_ID,
    repository_id: SAMPLE_REPOSITORY_ID,
    source_commit_sha: "2f09b31d67abf2519f43a8e41c302a321fb713de",
    status: "succeeded",
    execution_strategy: "hub_managed",
    external_workflow_run_id: null,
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
    id: "sample-deploy-dev",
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
    created_at: now,
    updated_at: now,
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
    window.sessionStorage.getItem(SAMPLE_MODE_KEY) === "enabled"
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
  if (cleanPath === "organizations") return [sampleOrganization];
  if (cleanPath === "projects") return sampleProjects;
  if (cleanPath.endsWith("/members"))
    return [
      { user_id: SAMPLE_USER_ID, username: "nicolai", role: "admin", is_active: true },
      { user_id: "sample-user-maya", username: "maya.chen", role: "developer", is_active: true },
    ];
  if (cleanPath === `projects/${SAMPLE_PROJECT_ID}`) return sampleProject;
  if (cleanPath.endsWith("/repositories")) return [repository];
  if (cleanPath.includes("/repositories/") && cleanPath.endsWith("/members"))
    return [
      { user_id: "sample-user-maya", role: "editor" },
      { user_id: "sample-user-alex", role: "viewer" },
    ];
  if (/^projects\/[^/]+\/repositories\/[^/]+$/.test(cleanPath)) return repository;
  if (cleanPath.endsWith("/services")) return [service];
  if (cleanPath.endsWith("/servers")) return [server];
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
  if (cleanPath.endsWith("/workflows")) return workflows;
  if (cleanPath.endsWith("/workflow-runs")) return workflowRuns;
  if (cleanPath.endsWith("/deployments")) return deployments;
  if (cleanPath.endsWith("/builds")) return builds;
  if (cleanPath.endsWith("/managed-deployments")) return managedDeployments;
  if (cleanPath.endsWith("/onboarding"))
    return { project_id: SAMPLE_PROJECT_ID, stage: "delivery_configured", blueprint_id: "sample-blueprint" };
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
      items: [
        {
          id: "sample-resource-db-01",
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
          created_at: now,
          expires_at: "2026-06-20T10:30:00.000Z",
        },
      ],
      next_cursor: null,
    };
  if (cleanPath.includes("/resources/"))
    return {
      id: "sample-resource-db-01",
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
      created_at: now,
      expires_at: "2026-06-20T10:30:00.000Z",
    };
  if (cleanPath.startsWith("projects/") || cleanPath.startsWith("organizations/")) return [];
  return [];
}
