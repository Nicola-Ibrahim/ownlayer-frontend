import { api } from "@/lib/api/client";
import type {
  Build,
  BuildAccepted,
  AcceptedBuildAction,
  BuildLogs,
  Deployment,
  ManagedDeployment,
  ManagedDeploymentAccepted,
  ManagedDeploymentLogs,
  SourceRevision,
  Workflow,
  WorkflowActionAccepted,
  WorkflowRun,
  WorkflowRunLog,
} from "@/lib/api/contracts";
import { streamEvents } from "@/lib/api/events";

const repositoryPath = (projectId: string, repositoryId: string) =>
  `projects/${encodeURIComponent(projectId)}/repositories/${encodeURIComponent(repositoryId)}`;

export const resolveSourceRevision = (
  projectId: string,
  repositoryId: string,
  ref: string,
  signal?: AbortSignal,
) =>
  api<SourceRevision>(
    `${repositoryPath(projectId, repositoryId)}/source-revisions/resolve?ref=${encodeURIComponent(ref)}`,
    { signal },
  );

export const listBuilds = (projectId: string, repositoryId: string, signal?: AbortSignal) =>
  api<Build[]>(
    `projects/${encodeURIComponent(projectId)}/builds?repository_id=${encodeURIComponent(repositoryId)}`,
    { signal },
  );

export const requestBuild = (
  projectId: string,
  repositoryId: string,
  body: {
    service_id: string | null;
    source_commit_sha: string;
    dockerfile_path: string;
    build_context: string;
    architecture: "linux_amd64" | "linux_arm64";
  },
) =>
  api<BuildAccepted>(`projects/${encodeURIComponent(projectId)}/builds`, {
    method: "POST",
    body: JSON.stringify({ ...body, repository_id: repositoryId }),
  });

export const getBuild = (projectId: string, _repositoryId: string, buildId: string, signal?: AbortSignal) =>
  api<Build>(`projects/${encodeURIComponent(projectId)}/builds/${encodeURIComponent(buildId)}`, { signal });

export const getBuildLogs = (
  projectId: string,
  repositoryId: string,
  buildId: string,
  signal?: AbortSignal,
) =>
  api<BuildLogs>(`projects/${encodeURIComponent(projectId)}/builds/${encodeURIComponent(buildId)}/logs`, {
    signal,
  });

export const listManagedDeployments = (projectId: string, repositoryId: string, signal?: AbortSignal) =>
  api<ManagedDeployment[]>(
    `projects/${encodeURIComponent(projectId)}/deployments?repository_id=${encodeURIComponent(repositoryId)}`,
    { signal },
  );

export const getManagedDeployment = (projectId: string, deploymentId: string, signal?: AbortSignal) =>
  api<ManagedDeployment>(
    `projects/${encodeURIComponent(projectId)}/deployments/${encodeURIComponent(deploymentId)}`,
    { signal },
  );

export const requestPersistentDeployment = (
  projectId: string,
  repositoryId: string,
  serviceId: string,
  buildId: string,
  environmentId: string,
) =>
  api<ManagedDeploymentAccepted>(`projects/${encodeURIComponent(projectId)}/deployments`, {
    method: "POST",
    body: JSON.stringify({
      kind: "persistent",
      repository_id: repositoryId,
      service_id: serviceId,
      build_id: buildId,
      environment_id: environmentId,
    }),
  });

export const promoteDeployment = (projectId: string, deploymentId: string, productionEnvironmentId: string) =>
  api<ManagedDeploymentAccepted>(
    `projects/${encodeURIComponent(projectId)}/deployments/${encodeURIComponent(deploymentId)}/promote`,
    {
      method: "POST",
      body: JSON.stringify({ production_environment_id: productionEnvironmentId }),
    },
  );

export const getManagedDeploymentLogs = (
  projectId: string,
  repositoryId: string,
  deploymentId: string,
  signal?: AbortSignal,
) =>
  api<ManagedDeploymentLogs>(
    `projects/${encodeURIComponent(projectId)}/deployments/${encodeURIComponent(deploymentId)}/logs`,
    { signal },
  );

export const cancelBuild = (projectId: string, repositoryId: string, buildId: string) =>
  api<AcceptedBuildAction>(
    `projects/${encodeURIComponent(projectId)}/builds/${encodeURIComponent(buildId)}/cancel`,
    { method: "POST", body: "{}" },
  );

export const retryBuild = (projectId: string, repositoryId: string, buildId: string) =>
  api<AcceptedBuildAction>(
    `projects/${encodeURIComponent(projectId)}/builds/${encodeURIComponent(buildId)}/retry`,
    { method: "POST", body: "{}" },
  );

export async function streamBuildEvents(
  projectId: string,
  _repositoryId: string,
  buildId: string,
  signal: AbortSignal,
  onEvent: (event: { id?: string; type: string; data: string }) => void,
  lastEventId?: string,
  onOpen?: () => void,
) {
  const path = `/api/v1/projects/${encodeURIComponent(projectId)}/builds/${encodeURIComponent(buildId)}/events`;
  return streamEvents(
    path,
    /^\/api\/v1\/projects\/[^/]+\/builds\/[0-9a-f-]+\/events$/i,
    signal,
    onEvent,
    lastEventId,
    onOpen,
  );
}

export async function streamManagedDeploymentEvents(
  projectId: string,
  _repositoryId: string,
  deploymentId: string,
  signal: AbortSignal,
  onEvent: (event: { id?: string; type: string; data: string }) => void,
  lastEventId?: string,
  onOpen?: () => void,
) {
  const path = `/api/v1/projects/${encodeURIComponent(projectId)}/deployments/${encodeURIComponent(deploymentId)}/events`;
  return streamEvents(
    path,
    /^\/api\/v1\/projects\/[^/]+\/deployments\/[0-9a-f-]+\/events$/i,
    signal,
    onEvent,
    lastEventId,
    onOpen,
  );
}

export const listWorkflows = (projectId: string, repositoryId: string, signal?: AbortSignal) =>
  api<Workflow[]>(`projects/${projectId}/repositories/${repositoryId}/workflows`, { signal });

export const listWorkflowRuns = (projectId: string, repositoryId: string, signal?: AbortSignal) =>
  api<WorkflowRun[]>(`projects/${projectId}/repositories/${repositoryId}/workflow-runs`, { signal });

export const getWorkflowRun = (
  projectId: string,
  repositoryId: string,
  runId: string,
  signal?: AbortSignal,
) =>
  api<WorkflowRun>(`projects/${projectId}/repositories/${repositoryId}/workflow-runs/${runId}`, { signal });

export const getWorkflowRunLogs = (
  projectId: string,
  repositoryId: string,
  runId: string,
  signal?: AbortSignal,
) =>
  api<WorkflowRunLog[]>(`projects/${projectId}/repositories/${repositoryId}/workflow-runs/${runId}/logs`, {
    signal,
  });

export const listDeployments = (projectId: string, repositoryId: string, signal?: AbortSignal) =>
  api<Deployment[]>(`projects/${projectId}/repositories/${repositoryId}/provider-deployments`, { signal });

export const getDeployment = (
  projectId: string,
  repositoryId: string,
  deploymentId: string,
  signal?: AbortSignal,
) =>
  api<Deployment>(
    `projects/${projectId}/repositories/${repositoryId}/provider-deployments/${encodeURIComponent(deploymentId)}`,
    { signal },
  );

export const dispatchWorkflow = (
  projectId: string,
  repositoryId: string,
  workflowId: string,
  branch: string,
  inputs: Record<string, string>,
) =>
  api<WorkflowActionAccepted>(
    `projects/${projectId}/repositories/${repositoryId}/workflows/${encodeURIComponent(workflowId)}/dispatch`,
    { method: "POST", body: JSON.stringify({ branch, inputs }) },
  );

export const actOnWorkflowRun = (
  projectId: string,
  repositoryId: string,
  runId: string,
  action: "retry" | "cancel",
) =>
  api<WorkflowActionAccepted>(
    `projects/${projectId}/repositories/${repositoryId}/workflow-runs/${encodeURIComponent(runId)}/${action}`,
    { method: "POST", body: "{}" },
  );
