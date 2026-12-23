/** Response shapes verified against the current backend API. */
export type Environment = {
  id: string;
  name: string;
  lifetime: "ephemeral" | "persistent";
  maximum_lifetime_seconds: number | null;
  customer_server_id: string | null;
  domain: string | null;
};
export type Project = {
  project_id: string;
  organization_id: string;
  name: string;
  environments: Environment[];
};

export type BrowserIdentity = {
  user_id: string;
  session_id: string;
};

export type BrowserPrincipal = BrowserIdentity & {
  user_name: string;
  display_name: string | null;
  role: string | null;
  scopes: string[];
  memberships: { project_id: string; project_name: string; role: string }[];
};

export type BrowserEnvelope = {
  csrf_token?: string;
  principal: BrowserIdentity;
  absolute_expires_at?: string;
};

export type Organization = {
  organization_id: string;
  name: string;
  role: "owner" | "admin" | "member";
  max_projects: number | null;
  max_members: number | null;
};

export type CreatedOrganization = {
  organization_id: string;
  name: string;
  role: Organization["role"];
};

export type CreatedProject = {
  project_id: string;
  organization_id: string;
  name: string;
};

export type RepositoryCapabilities = {
  role: "admin" | "editor" | "viewer" | null;
  can_read: boolean;
  can_dispatch_workflows: boolean;
  can_retry_workflows: boolean;
  can_cancel_workflows: boolean;
};

export type ProjectRepository = {
  id: string;
  project_id: string;
  connector_id: string;
  provider_repository_id: string;
  slug: string;
  web_url: string;
  default_branch: string;
  provider: string;
  connected: boolean;
  capabilities?: RepositoryCapabilities;
};

export type ProjectConnector = {
  id: string;
  project_id: string;
  provider: string;
  account: string;
  connected_by: string;
  connected_at: string;
  connected: boolean;
};

export type AvailableRepository = {
  provider_repository_id: string;
  slug: string;
  web_url: string;
  default_branch: string;
  private: boolean;
};

export type Workflow = {
  id: string;
  name: string;
  path: string;
  state: string;
  html_url: string;
};

export type WorkflowRun = {
  id: string;
  workflow_id: string;
  workflow_name: string;
  build_id?: string | null;
  display_title?: string | null;
  operation_id?: string | null;
  status: string;
  conclusion: string | null;
  event: string;
  branch: string;
  commit_sha: string;
  web_url: string;
  created_at: string;
  updated_at: string;
};

export type WorkflowRunLog = { name: string; content: string };

export type SourceRevision = { requested_ref: string; commit_sha: string };
export type Build = {
  id: string;
  project_id: string;
  repository_id: string;
  source_commit_sha: string;
  status: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  execution_strategy: "hub_managed" | "customer_github_actions";
  external_workflow_run_id: string | null;
  external_cancellation_pending: boolean;
  generation: number;
  attempts: number;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  failure_code: string | null;
  artifact_digest: string | null;
  service_id: string | null;
  service_configuration_revision: number | null;
};
export type BuildAccepted = {
  build_id: string;
  project_id: string;
  repository_id: string;
  source_commit_sha: string;
  status: "queued";
  execution_strategy: "hub_managed" | "customer_github_actions";
  generation: number;
  status_url: string;
  events_url: string;
  service_id?: string | null;
  service_configuration_revision?: number | null;
};
export type BuildLogs = { build_id: string; generation: number; content: string };
export type ManagedDeployment = {
  id: string;
  project_id: string;
  repository_id: string;
  environment_id: string;
  build_id: string;
  source_commit_sha: string;
  status: "requested" | "deploying" | "verifying" | "ready" | "failed" | "cancelled" | "deleting" | "deleted";
  generation: number;
  attempts: number;
  created_at: string;
  started_at: string | null;
  ready_at: string | null;
  completed_at: string | null;
  endpoint: string | null;
  failure_code: string | null;
};
export type ManagedDeploymentAccepted = {
  deployment_id: string;
  environment_id: string;
  build_id: string;
  status: "requested";
  generation: number;
  status_url: string;
  events_url: string;
};
export type ManagedDeploymentLogs = { deployment_id: string; generation: number; content: string };

export type Deployment = {
  id: string;
  environment: string;
  state: string;
  ref: string;
  commit_sha: string;
  web_url: string | null;
  created_at: string;
  updated_at: string;
  developers_hub?: {
    operation_id: string;
    build_id: string;
    source_commit_sha: string;
    configuration_digest: string;
    image_digest?: string | null;
    workflow_run_id?: string | null;
  } | null;
};

export type AcceptedBuildAction = {
  build_id: string;
  status: "queued" | "cancelled";
  generation: number;
  status_url: string;
  events_url: string;
};

export type AcceptedDeploymentDeletion = {
  deployment_id: string;
  status: "deleting" | "deleted";
  generation: number;
  status_url: string;
  events_url: string;
};

export type ResourceOption = {
  template_id: string;
  version: string;
  target_id: string;
  size: {
    id: string;
    cpu_millis: number;
    memory_bytes: number;
    storage_bytes: number;
    storage_enforcement: "reservation_only";
  };
  max_lifetime_seconds: number;
  requestable: boolean;
  unavailable_reason: string | null;
};
export type ResourceCatalog = {
  project_id: string;
  templates: ResourceOption[];
  virtual_machines?: ResourceOption[];
  message: string;
};
export type ResourceRequest = {
  environment_id: string;
  version: string;
  display_name: string;
  template_id: string;
  target_id: string;
  size_id: string;
  ttl_seconds?: number;
};

export type Resource = {
  id: string;
  project_id: string;
  owner_id: string;
  environment_id: string | null;
  display_name: string;
  template_id: string;
  target_id: string;
  size_id: string;
  desired_state: "running" | "deleted";
  status: "pending" | "provisioning" | "ready" | "failed" | "deleting" | "cleanup_failed" | "deleted";
  revision: number;
  created_at: string;
  expires_at: string;
  failure_code: string | null;
};

export type Operation = {
  id: string;
  resource_id: string;
  action: "provision" | "delete" | "reconcile";
  status: "pending" | "running" | "succeeded" | "failed" | "cancelled";
  attempts: number;
  next_attempt_at: string;
  error_code?: string | null;
};
export type AcceptedResourceOperation = {
  status: Operation["status"];
  status_url: string;
  events_url: string;
  resource_id: string;
  operation_id: string;
  replayed?: boolean;
};
export type WorkflowActionAccepted = { repository_id: string; accepted?: boolean };
export type ConnectionDetails = {
  connection_string: string;
  host: string;
  port: number;
  database: string;
  user: string;
  instructions: string;
};
