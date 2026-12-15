import { api } from "@/lib/api/client";

export type HostingBlueprint = { id: string; version: string; name: string; description: string };
export type SelectedHostingBlueprint = {
  project_id: string;
  stage: string;
  revision: number;
  source_preparation_id: string;
  source_commit_sha: string;
  blueprint_id: string;
  blueprint_version: string;
  service_id: string;
  development_environment_id: string;
  production_environment_id: string;
  development_server_id: string;
  production_server_id: string;
  development_domain: string;
  production_domain: string;
  development_host_key_fingerprint: string;
  production_host_key_fingerprint: string;
};

export type ConfigurationPullRequestStatus = {
  project_id: string;
  onboarding_revision: number;
  pull_request_number: number;
  state: "open" | "closed";
  merged: boolean;
  base_branch: string;
  head_branch: string;
  head_commit_sha: string;
  expected_head_commit_sha: string;
  current_proposal_revision: boolean;
  approved_review_count: number;
  pull_request_url: string;
  updated_at: string;
};

export const listHostingBlueprints = (projectId: string, signal?: AbortSignal) =>
  api<HostingBlueprint[]>(`projects/${encodeURIComponent(projectId)}/hosting-blueprints`, { signal });

export const selectHostingBlueprint = (
  projectId: string,
  body: {
    blueprint_id: string;
    blueprint_version: string;
    service_id: string;
    source_preparation_id: string;
    development_environment_id: string;
    production_environment_id: string;
    development_server_id: string;
    production_server_id: string;
    development_domain: string;
    production_domain: string;
  },
) =>
  api<SelectedHostingBlueprint>(`projects/${encodeURIComponent(projectId)}/onboarding/blueprint`, {
    method: "PUT",
    body: JSON.stringify(body),
  });

export const proposeHostingConfiguration = (projectId: string) =>
  api<{
    project_id: string;
    stage: string;
    revision: number;
    pull_request_number: number;
    branch: string;
    pull_request_url: string;
    head_commit_sha: string;
  }>(`projects/${encodeURIComponent(projectId)}/onboarding/configuration`, { method: "POST" });

export const getConfigurationPullRequestStatus = (projectId: string, signal?: AbortSignal) =>
  api<ConfigurationPullRequestStatus>(`projects/${encodeURIComponent(projectId)}/onboarding/configuration`, {
    signal,
  });

export const acceptMergedConfiguration = (projectId: string) =>
  api<{
    project_id: string;
    stage: string;
    revision: number;
    pull_request_number: number;
    accepted_head_commit_sha: string;
    pull_request_url: string;
  }>(`projects/${encodeURIComponent(projectId)}/onboarding/configuration/accept`, { method: "POST" });

export const configureDeliveryEnvironments = (projectId: string, productionReviewerIds: number[]) =>
  api<{
    project_id: string;
    repository_id: string;
    environments: [string, string];
    secret_names: string[];
    onboarding_revision: number;
  }>(`projects/${encodeURIComponent(projectId)}/onboarding/delivery`, {
    method: "PUT",
    body: JSON.stringify({ production_reviewer_ids: productionReviewerIds }),
  });
