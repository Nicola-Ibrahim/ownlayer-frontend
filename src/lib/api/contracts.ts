/** Response shapes verified against the current Developers-Hub API. */
export type ProjectRepository = {
  id: string;
  slug: string;
  web_url: string;
  default_branch: string;
  provider: string;
};

export type ProjectConnector = {
  id: string;
  provider: string;
  account: string;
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
  state: string;
  html_url: string;
};

export type WorkflowRun = {
  id: string;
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
  size: { id: string; cpu_millis: number; memory_bytes: number; storage_bytes: number; storage_enforcement: string };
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

export type Operation = { id: string; resource_id: string; action: string; status: string; attempts: number; error_code?: string | null };
export type AcceptedWork = { status_url: string; events_url?: string | null; resource_id?: string | null; operation_id?: string | null; status: string };
export type ConnectionDetails = { connection_string: string; host: string; port: number; database: string; user: string; instructions: string };
export type Activity = { id: string; actor_id: string | null; resource_id: string; operation_id: string; action: string; created_at: string };
