import { api } from "@/lib/api/client";
import type { Deployment, ProjectRepository, Workflow, WorkflowRun, WorkflowRunLog } from "@/lib/api/contracts";

export const listRepositories = (projectId: string, signal?: AbortSignal) =>
  api<ProjectRepository[]>(`projects/${projectId}/repositories`, { signal });

export const getRepository = (projectId: string, repositoryId: string, signal?: AbortSignal) =>
  api<ProjectRepository>(`projects/${projectId}/repositories/${repositoryId}`, { signal });

export const listWorkflows = (projectId: string, repositoryId: string, signal?: AbortSignal) =>
  api<Workflow[]>(`projects/${projectId}/repositories/${repositoryId}/workflows`, { signal });

export const listWorkflowRuns = (projectId: string, repositoryId: string, signal?: AbortSignal) =>
  api<WorkflowRun[]>(`projects/${projectId}/repositories/${repositoryId}/workflow-runs`, { signal });

export const getWorkflowRun = (projectId: string, repositoryId: string, runId: string, signal?: AbortSignal) =>
  api<WorkflowRun>(`projects/${projectId}/repositories/${repositoryId}/workflow-runs/${runId}`, { signal });

export const getWorkflowRunLogs = (projectId: string, repositoryId: string, runId: string, signal?: AbortSignal) =>
  api<WorkflowRunLog[]>(`projects/${projectId}/repositories/${repositoryId}/workflow-runs/${runId}/logs`, { signal });

export const listDeployments = (projectId: string, repositoryId: string, signal?: AbortSignal) =>
  api<Deployment[]>(`projects/${projectId}/repositories/${repositoryId}/deployments`, { signal });

export const getDeployment = (projectId: string, repositoryId: string, deploymentId: string, signal?: AbortSignal) =>
  api<Deployment>(`projects/${projectId}/repositories/${repositoryId}/deployments/${encodeURIComponent(deploymentId)}`, { signal });

export const dispatchWorkflow = (projectId: string, repositoryId: string, workflowId: string, branch: string, inputs: Record<string, string>) =>
  api(`projects/${projectId}/repositories/${repositoryId}/workflows/${workflowId}/dispatch`, { method: "POST", body: JSON.stringify({ branch, inputs }) });

export const actOnWorkflowRun = (projectId: string, repositoryId: string, runId: string, action: "retry" | "cancel") =>
  api(`projects/${projectId}/repositories/${repositoryId}/workflow-runs/${runId}/${action}`, { method: "POST", body: "{}" });
