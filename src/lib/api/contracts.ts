/** Response shapes verified against the current Developers-Hub API. */
export type Environment = { id: string; name: string };
export type Project = {
  project_id: string;
  name: string;
  owning_team_name?: string | null;
  repository?: string | null;
  configured: boolean;
  environments: Environment[];
};

export type BrowserPrincipal = {
  user_id: string;
  user_name: string;
  session_id: string;
  project_id?: string | null;
  project_name?: string | null;
  role?: string | null;
  scopes: string[];
  csrf_token?: string;
  memberships: { project_id: string; project_name: string; role: string }[];
};
export type BrowserEnvelope = {
  csrf_token?: string;
  principal: BrowserPrincipal;
  absolute_expires_at?: string;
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
  capabilities?: RepositoryCapabilities;
};

export type ProjectConnector = {
  id: string;
  project_id: string;
  provider: string;
  account: string;
  connected_by: string;
  connected_at: string;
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

export type Deployment = {
  id: string;
  environment: string;
  state: string;
  ref: string;
  commit_sha: string;
  web_url: string | null;
  created_at: string;
  updated_at: string;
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
    storage_enforcement: string;
  };
  max_lifetime_seconds: number;
  requestable: boolean;
  unavailable_reason?: string | null;
};

export type Resource = {
  id: string;
  project_id: string;
  owner_id: string;
  environment_id?: string | null;
  display_name: string;
  template_id: string;
  target_id: string;
  size_id: string;
  desired_state: string;
  status: string;
  revision: number;
  created_at: string;
  expires_at: string;
  failure_code?: string | null;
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
export type AcceptedWork = {
  work_id: string;
  work_type: string;
  status: string;
  status_url: string;
  events_url: string | null;
  resource_id: string | null;
  operation_id: string | null;
  application_id: string | null;
  step_id: string | null;
  deployment_id: string | null;
  replayed: boolean;
};
export type WorkflowActionAccepted = { repository_id: string; accepted: boolean };
export type ConnectionDetails = {
  connection_string: string;
  host: string;
  port: number;
  database: string;
  user: string;
  instructions: string;
};
