import * as sample from "@/lib/sample/fixtures";

const {
  SAMPLE_ORGANIZATION_ID,
  SAMPLE_PROJECT_ID,
  SAMPLE_REPOSITORY_ID,
  SAMPLE_USER_ID,
  SAMPLE_RESOURCE_ID,
  sampleOrganization,
  sampleProjects,
  now,
  sampleResource,
  sampleProvisioningResource,
  sampleCleanupFailedResource,
  sampleDeletingResource,
  sampleResources,
  repository,
  repositoryWeb,
  sampleSourcePreparation,
  service,
  server,
  pendingServer,
  builds,
  managedDeployments,
  workflows,
  workflowRuns,
  deployments,
} = sample;

export function getSampleOperationId(resourceId: string) {
  const operationByResource: Record<string, string> = {
    [sampleResource.id]: "OP-1042",
    [sampleProvisioningResource.id]: "OP-SAMPLE-PROVISIONING",
    [sampleCleanupFailedResource.id]: "OP-SAMPLE-CLEANUP-FAILED",
    [sampleDeletingResource.id]: "OP-SAMPLE-DELETING",
  };
  return operationByResource[resourceId] ?? null;
}

export function getSampleApiResponse(path: string, init: RequestInit = {}) {
  const query = new URLSearchParams(path.split("?")[1] ?? "");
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
  if (cleanPath.endsWith("/resource-operations/OP-1042"))
    return {
      id: "OP-1042",
      resource_id: SAMPLE_RESOURCE_ID,
      action: "provision",
      status: "succeeded",
      attempts: 1,
      next_attempt_at: now,
      error_code: null,
    };
  if (cleanPath.includes("/resource-operations/OP-SAMPLE-")) {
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
  const repositoryMembersPath = cleanPath.match(/^projects\/([^/]+)\/repositories\/([^/]+)\/members$/);
  if (repositoryMembersPath)
    return repositoryMembersPath[1] === SAMPLE_PROJECT_ID && repositoryMembersPath[2] === SAMPLE_REPOSITORY_ID
      ? [
          { user_id: "sample-user-maya", role: "editor" },
          { user_id: "sample-user-alex", role: "viewer" },
        ]
      : [];
  if (cleanPath === `projects/${SAMPLE_PROJECT_ID}/members`)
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
  if (/^projects\/[^/]+\/repositories\/[^/]+$/.test(cleanPath))
    return cleanPath.includes(SAMPLE_PROJECT_ID)
      ? cleanPath.endsWith(repositoryWeb.id)
        ? repositoryWeb
        : repository
      : [];
  if (cleanPath.endsWith("/services")) return cleanPath.includes(SAMPLE_PROJECT_ID) ? [service] : [];
  if (cleanPath.endsWith("/environment-instances")) return { items: [], next_cursor: null };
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
  const repositoryDeliveryPath = cleanPath.match(/^projects\/[^/]+\/repositories\/([^/]+)\/workflow-runs$/);
  if (repositoryDeliveryPath) {
    const repositoryId = decodeURIComponent(repositoryDeliveryPath[1]);
    if (repositoryId !== SAMPLE_REPOSITORY_ID) return [];
    return workflowRuns;
  }
  if (cleanPath.includes("/provider-deployments")) return deployments;
  if (/^projects\/[^/]+\/deployments\//.test(cleanPath)) {
    if (cleanPath.endsWith("/logs"))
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
    const deploymentId = cleanPath.split("/").at(-1);
    const deployment = managedDeployments.find((item) => item.id === deploymentId);
    return deployment ?? managedDeployments;
  }
  if (/^projects\/[^/]+\/deployments$/.test(cleanPath)) {
    const repositoryId = query.get("repository_id");
    return repositoryId
      ? managedDeployments.filter((item) => item.repository_id === repositoryId)
      : managedDeployments;
  }
  if (cleanPath.endsWith("/builds")) return builds;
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
        version: "1",
        name: "Single VPS · Docker Compose",
        description: "Customer-owned VPS with HTTPS reverse proxy and PostgreSQL.",
      },
    ];
  if (cleanPath.endsWith("/catalog"))
    return {
      project_id: SAMPLE_PROJECT_ID,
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
            storage_enforcement: "reservation_only",
          },
          max_lifetime_seconds: 604800,
          requestable: true,
          unavailable_reason: null,
        },
      ],
      virtual_machines: [],
      message: "Resource options are available for this project.",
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
