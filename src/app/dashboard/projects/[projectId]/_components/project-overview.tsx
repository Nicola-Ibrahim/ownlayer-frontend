"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { listWorkflowRuns } from "@/lib/api/delivery";
import { listRepositories } from "@/lib/api/repositories";
import { listResources } from "@/lib/api/resources";
import type { ProjectRepository, Resource, WorkflowRun } from "@/lib/api/contracts";
import { ActivitySummary } from "./activity-summary";
import { useWorkspace } from "@/providers/workspace-provider";

export function ProjectOverview() {
  const { project, principal } = useWorkspace();
  const [repos, setRepos] = useState<ProjectRepository[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [repoError, setRepoError] = useState("");
  const [resourceError, setResourceError] = useState("");
  const [runError, setRunError] = useState("");
  const [repoLoading, setRepoLoading] = useState(true);
  const [resourceLoading, setResourceLoading] = useState(true);
  const [runLoading, setRunLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  const projectId = project?.project_id ?? "";

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(() => {
      if (!active) return;
      setRepoLoading(true);
      setResourceLoading(true);
      setRunLoading(true);
      setRepoError("");
      setResourceError("");
      setRunError("");
    });

    void listRepositories(projectId, signal)
      .then(async (data) => {
        if (!active) return;
        setRepos(data);
        const recent = await Promise.allSettled(
          data.slice(0, 3).map((repo) => listWorkflowRuns(projectId, repo.id, signal)),
        );
        if (!active) return;
        const visibleRuns = recent.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
        visibleRuns.sort((left, right) => Date.parse(right.created_at) - Date.parse(left.created_at));
        setRuns(visibleRuns.slice(0, 5));
        if (recent.some((result) => result.status === "rejected"))
          setRunError("Some recent provider runs could not be loaded.");
        setRunLoading(false);
      })
      .catch((cause) => {
        if (active) setRepoError(cause instanceof Error ? cause.message : "Repositories are unavailable.");
      })
      .finally(() => {
        if (active) {
          setRepoLoading(false);
          setRunLoading(false);
        }
      });

    void listResources(projectId, null, signal)
      .then((page) => {
        if (active) setResources(page.items ?? []);
      })
      .catch((cause) => {
        if (active) setResourceError(cause instanceof Error ? cause.message : "Resources are unavailable.");
      })
      .finally(() => {
        if (active) setResourceLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [projectId, revision]);
  return (
    <div className="content-wrap">
      <header className="page-heading">
        <div>
          <div className="eyebrow">PROJECT WORKSPACE</div>
          <h1>{project?.name}</h1>
          <p>Repositories, delivery and temporary infrastructure for this project.</p>
        </div>
        <div className="actions">
          <button className="secondary-button" onClick={() => setRevision((value) => value + 1)}>
            Refresh
          </button>
          <Link className="primary-button" href={`/dashboard/projects/${projectId}/resources`}>
            Request a database
          </Link>
        </div>
      </header>
      <div className="notice">
        Environments:{" "}
        {project?.environments.map((environment) => environment.name).join(" · ") || "None configured"}
      </div>

      <div className="grid cols3 project-stats">
        <section className="panel">
          <small>Repositories</small>
          <strong>{repoLoading ? "—" : repoError ? "—" : repos.length}</strong>
          <Link href={`/dashboard/projects/${projectId}/repositories`}>View repositories →</Link>
          {repoError && <small role="status">Repository summary unavailable</small>}
        </section>
        <section className="panel">
          <small>Loaded resources</small>
          <strong>{resourceLoading ? "—" : resourceError ? "—" : resources.length}</strong>
          <Link href={`/dashboard/projects/${projectId}/resources`}>View resources →</Link>
          {resourceError && <small role="status">Resource summary unavailable</small>}
        </section>
        <section className="panel">
          <small>Environments</small>
          <strong>{project?.environments.length ?? "—"}</strong>
          <Link href={`/dashboard/projects/${projectId}/settings`}>Project configuration →</Link>
        </section>
      </div>

      <section className="panel overview-list">
        <header className="panel-heading">
          <div>
            <div className="eyebrow">CONNECTED REPOSITORIES</div>
            <h2>Repositories</h2>
          </div>
          <Link href={`/dashboard/projects/${projectId}/repositories`}>View all →</Link>
        </header>
        {repoLoading ? (
          <p role="status">Loading repositories…</p>
        ) : repoError ? (
          <p role="alert" className="alert error">
            {repoError}
          </p>
        ) : repos.length ? (
          <ul>
            {repos.slice(0, 5).map((repo) => (
              <li key={repo.id}>
                <Link href={`/dashboard/projects/${projectId}/repositories/${repo.id}`}>{repo.slug}</Link>
                <span className="mono">{repo.default_branch}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-state">No repositories connected.</p>
        )}
      </section>

      <div className="grid wide-narrow overview-middle">
        <section className="panel overview-list">
          <header className="panel-heading">
            <div>
              <div className="eyebrow">RECENT DELIVERY</div>
              <h2>Workflow runs</h2>
              <p>Recent runs from up to three connected repositories.</p>
            </div>
            <Link href={`/dashboard/projects/${projectId}/delivery`}>View delivery →</Link>
          </header>
          {runLoading ? (
            <p role="status">Loading recent provider runs…</p>
          ) : runError ? (
            <p role="status">{runError}</p>
          ) : runs.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Workflow</th>
                    <th>Status</th>
                    <th>Branch</th>
                    <th>Commit</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((run) => (
                    <tr key={run.id}>
                      <td>{run.workflow_name}</td>
                      <td>
                        {run.status}
                        {run.conclusion ? ` · ${run.conclusion}` : ""}
                      </td>
                      <td>{run.branch}</td>
                      <td className="mono">{run.commit_sha.slice(0, 8)}</td>
                      <td>{new Date(run.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty-state">
              {repos.length
                ? "No recent workflow runs were returned."
                : "Connect a repository to see delivery runs."}
            </p>
          )}
        </section>
        <ActivitySummary />
      </div>

      <section className="panel overview-list">
        <header className="panel-heading">
          <div>
            <div className="eyebrow">TEMPORARY RESOURCES</div>
            <h2>Recent resources</h2>
          </div>
          <Link href={`/dashboard/projects/${projectId}/resources`}>View resources →</Link>
        </header>
        {resourceLoading ? (
          <p role="status">Loading resources…</p>
        ) : resourceError ? (
          <p role="status">{resourceError}</p>
        ) : resources.length ? (
          <ul>
            {resources.slice(0, 5).map((resource) => (
              <li key={resource.id}>
                <Link href={`/dashboard/projects/${projectId}/resources/${resource.id}`}>
                  {resource.display_name}
                </Link>
                <span>
                  {resource.status} · expires {new Date(resource.expires_at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-state">No temporary resources yet.</p>
        )}
      </section>
      <section className="panel project-context">
        <header className="panel-heading">
          <div>
            <div className="eyebrow">PROJECT CONTEXT</div>
            <h2>Workspace details</h2>
          </div>
        </header>
        <dl className="detail-facts">
          <div>
            <dt>Project</dt>
            <dd>{project?.name}</dd>
          </div>
          <div>
            <dt>Your role</dt>
            <dd>
              {principal?.memberships.find((membership) => membership.project_id === project?.project_id)
                ?.role ?? "Member"}
            </dd>
          </div>
          <div>
            <dt>Owning team</dt>
            <dd>{project?.owning_team_name ?? "Not specified"}</dd>
          </div>
          <div>
            <dt>Environments</dt>
            <dd>
              {project?.environments.map((environment) => environment.name).join(" · ") || "None configured"}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
