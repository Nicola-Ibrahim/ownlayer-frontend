"use client";

import "./preview-presentation.module.css";
import { useMemo, useState } from "react";
import { StatusBadge } from "@/components/ui/status-badge";

import { projects, names, times, resourceRows } from "./preview-data";
import { PreviewFrame } from "./preview-frame";

export default function PreviewPage() {
  const [projectId, setProjectId] = useState(projects[0].id);
  const [section, setSection] = useState("overview");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("Workflow runs");
  const [repository, setRepository] = useState("");
  const [notice, setNotice] = useState("");
  const project = projects.find((item) => item.id === projectId) ?? projects[0];
  const filteredProjects = useMemo(
    () => projects.filter((item) => `${item.name} ${item.team}`.toLowerCase().includes(search.toLowerCase())),
    [search],
  );
  const go = (next: string) => {
    setSection(next);
    setRepository("");
    setNotice("");
  };
  const button = (label: string) => (
    <button
      className="secondary-button"
      onClick={() => setNotice(`${label} is simulated in this read-only preview.`)}
    >
      {label}
    </button>
  );
  const status = (value: string) => (
    <StatusBadge
      variant="tag"
      tone={value === "Success" || value === "Ready" ? "good" : value === "Failed" ? "bad" : undefined}
    >
      {value}
    </StatusBadge>
  );
  const repos = project.repos.map((slug, index) => ({
    id: `${project.id}-repo-${index + 1}`,
    slug,
    branch: index === 1 ? "develop" : "main",
    language: ["TypeScript", "Python", "Go", "Terraform"][index % 4],
    updated: times[index % times.length],
  }));

  return (
    <PreviewFrame
      project={project}
      projectId={projectId}
      section={section}
      onNavigate={go}
      onProjectChange={(id) => {
        setProjectId(id);
        setSection("overview");
        setNotice("");
      }}
    >
      {notice && (
        <p className="alert success" role="status">
          {notice}
        </p>
      )}
      {section === "projects" ? (
        <>
          <header className="page-heading">
            <div>
              <div className="eyebrow">WORKSPACE DIRECTORY</div>
              <h1>All projects</h1>
              <p>Browse five sample engineering workspaces and open their dashboards.</p>
            </div>
            <span className="tag">5 sample projects</span>
          </header>
          <div className="toolbar">
            <input
              className="search"
              type="search"
              placeholder="Search projects…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <small>{filteredProjects.length} projects shown</small>
          </div>
          <div className="grid cols3 project-grid">
            {filteredProjects.map((item) => (
              <article className="panel project-card" key={item.id}>
                <div className="project-title">
                  <div className="project-icon">{item.name[0]}</div>
                  <div>
                    <h3>{item.name}</h3>
                    <small>{item.team}</small>
                  </div>
                  <span className="tag">Admin</span>
                </div>
                <div className="preview-project-metrics">
                  <span>
                    <strong>{item.repos.length}</strong>
                    <small>Repositories</small>
                  </span>
                  <span>
                    <strong>{item.resources}</strong>
                    <small>Resources</small>
                  </span>
                </div>
                <div>
                  <small>Environments</small>
                  <p>{item.envs.join(" · ")}</p>
                </div>
                <div className="project-card-foot">
                  <button
                    onClick={() => {
                      setProjectId(item.id);
                      go("overview");
                    }}
                  >
                    Open project workspace →
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      ) : section === "overview" ? (
        <>
          <header className="page-heading">
            <div>
              <div className="eyebrow">PROJECT WORKSPACE / OVERVIEW</div>
              <h1>{project.name}</h1>
              <p>{project.team} · Development workspace at a glance.</p>
            </div>
            <div className="actions">
              {button("Refresh overview")}
              {button("Request a database")}
            </div>
          </header>
          <div className="notice">Environments: {project.envs.join(" · ")}</div>
          <div className="grid cols3 project-stats">
            {[
              ["Repositories", project.repos.length, "View repositories", "repositories"],
              ["Active resources", project.resources, "View resources", "resources"],
              ["Environments", project.envs.length, "Project configuration", "settings"],
            ].map(([label, count, action, id]) => (
              <section className="panel" key={label}>
                <small>{label}</small>
                <strong>{count}</strong>
                <button className="preview-text-button" onClick={() => go(id as string)}>
                  {action} →
                </button>
              </section>
            ))}
          </div>
          <div className="preview-two-col">
            <section className="panel overview-list">
              <header className="panel-heading">
                <div>
                  <div className="eyebrow">CONNECTED REPOSITORIES</div>
                  <h2>Repositories</h2>
                </div>
                <button onClick={() => go("repositories")}>View all →</button>
              </header>
              <ul>
                {repos.slice(0, 4).map((repo) => (
                  <li key={repo.id}>
                    <button
                      className="preview-text-button"
                      onClick={() => {
                        setRepository(repo.slug);
                        go("repositories");
                        setRepository(repo.slug);
                      }}
                    >
                      {repo.slug}
                    </button>
                    <span className="mono">{repo.branch}</span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="panel overview-list">
              <header className="panel-heading">
                <div>
                  <div className="eyebrow">RECENT DELIVERY</div>
                  <h2>Workflow runs</h2>
                </div>
                <button onClick={() => go("delivery")}>View delivery →</button>
              </header>
              <ul>
                {["Build and test", "Deploy staging", "Dependency audit"].map((name, i) => (
                  <li key={name}>
                    <span>{name}</span>
                    {status(i === 1 ? "Running" : "Success")}
                    <small>{times[i]}</small>
                  </li>
                ))}
              </ul>
            </section>
          </div>
          <section className="panel overview-list">
            <header className="panel-heading">
              <div>
                <div className="eyebrow">TEMPORARY RESOURCES</div>
                <h2>Recent resources</h2>
              </div>
              <button onClick={() => go("resources")}>View resources →</button>
            </header>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Resource</th>
                    <th>Engine</th>
                    <th>State</th>
                    <th>Expires</th>
                  </tr>
                </thead>
                <tbody>
                  {resourceRows(project)
                    .slice(0, 3)
                    .map((row) => (
                      <tr key={row.id}>
                        <td>{row.name}</td>
                        <td>PostgreSQL 16</td>
                        <td>{status(row.state)}</td>
                        <td>{row.expires}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : section === "repositories" ? (
        <>
          <header className="page-heading">
            <div>
              <div className="eyebrow">PROJECT WORKSPACE / SOURCE CONTROL</div>
              <h1>{repository || "Repositories"}</h1>
              <p>
                {repository
                  ? `Repository details for ${repository}.`
                  : `${repos.length} repositories connected to ${project.name}.`}
              </p>
            </div>
            <div className="actions">
              {repository && (
                <button className="secondary-button" onClick={() => setRepository("")}>
                  ← All repositories
                </button>
              )}
              {button("Connect repository")}
            </div>
          </header>
          {repository ? (
            <div className="grid cols2">
              <section className="panel">
                <div className="eyebrow">REPOSITORY</div>
                <h2>{repository}</h2>
                <p>Connected through GitHub · Default branch: main</p>
                <p>Repository access is managed independently from project membership.</p>
                {button("Refresh repository")}
              </section>
              <section className="panel">
                <h2>Project members</h2>
                {names.slice(0, 3).map((name, i) => (
                  <p className="preview-person" key={name}>
                    <span className="avatar">{name[0]}</span>
                    {name}
                    <span className="tag">{i ? "Viewer" : "Editor"}</span>
                  </p>
                ))}
                {button("Grant repository access")}
              </section>
            </div>
          ) : (
            <div className="grid cols2">
              {repos.map((repo, i) => (
                <article className="panel preview-repo-card" key={repo.id}>
                  <div className="project-title">
                    <div className="project-icon">⌘</div>
                    <div>
                      <h2>{repo.slug}</h2>
                      <small>{project.team}</small>
                    </div>
                    <span className="tag">Private</span>
                  </div>
                  <div className="preview-project-metrics">
                    <span>
                      <strong>{repo.language}</strong>
                      <small>Primary language</small>
                    </span>
                    <span>
                      <strong>{repo.branch}</strong>
                      <small>Default branch</small>
                    </span>
                  </div>
                  <p>
                    Updated {repo.updated} · {12 + i * 7} contributors
                  </p>
                  <button className="preview-text-button" onClick={() => setRepository(repo.slug)}>
                    View repository →
                  </button>
                </article>
              ))}
            </div>
          )}
        </>
      ) : section === "delivery" ? (
        <>
          <header className="page-heading">
            <div>
              <div className="eyebrow">PROJECT WORKSPACE / CI/CD</div>
              <h1>Delivery</h1>
              <p>Workflows, runs and deployments across connected repositories.</p>
            </div>
            {button("Refresh delivery")}
          </header>
          <div className="preview-tabs" role="tablist">
            {["Workflows", "Workflow runs", "Deployments"].map((item) => (
              <button
                role="tab"
                aria-selected={tab === item}
                className={tab === item ? "selected" : ""}
                key={item}
                onClick={() => setTab(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <section className="panel">
            <div className="toolbar">
              <label>
                Repository{" "}
                <select>
                  <option>All repositories</option>
                  {repos.map((repo) => (
                    <option key={repo.id}>{repo.slug}</option>
                  ))}
                </select>
              </label>
              <span className="tag">Synced 2 minutes ago</span>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    {(tab === "Workflows"
                      ? ["Workflow", "Repository", "State", "Last run"]
                      : tab === "Deployments"
                        ? ["Environment", "Version", "State", "Deployed"]
                        : ["Workflow", "Repository", "Branch", "Status", "Created"]
                    ).map((label) => (
                      <th key={label}>{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 5 }, (_, i) => (
                    <tr key={i}>
                      <td>
                        {tab === "Deployments"
                          ? project.envs[i % project.envs.length]
                          : [
                              "Build and test",
                              "Deploy staging",
                              "Dependency audit",
                              "Publish package",
                              "Release production",
                            ][i]}
                      </td>
                      <td>{tab === "Deployments" ? `v2.${18 - i}.0` : repos[i % repos.length].slug}</td>
                      <td>
                        {tab === "Workflows"
                          ? status("Active")
                          : tab === "Deployments"
                            ? status(i === 0 ? "Ready" : "Success")
                            : ["main", "feature/payment-retry", "develop", "main", "release/2.17"][i]}
                      </td>
                      {tab !== "Workflows" && tab !== "Deployments" && (
                        <td>{status(["Success", "Running", "Success", "Failed", "Success"][i])}</td>
                      )}
                      <td>{times[i]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : section === "resources" ? (
        <>
          <header className="page-heading">
            <div>
              <div className="eyebrow">PROJECT WORKSPACE / INFRASTRUCTURE</div>
              <h1>Resources</h1>
              <p>Temporary databases and their lifecycle in {project.name}.</p>
            </div>
            {button("Request database")}
          </header>
          <div className="grid cols3 project-stats">
            {[
              ["Total resources", project.resources],
              ["Ready", Math.max(1, project.resources - 1)],
              ["Expiring soon", 1],
            ].map(([label, value]) => (
              <section className="panel" key={label}>
                <small>{label}</small>
                <strong>{value}</strong>
              </section>
            ))}
          </div>
          <section className="panel">
            <div className="toolbar">
              <input className="search" placeholder="Search resources…" />
              <select>
                <option>All statuses</option>
                <option>Ready</option>
                <option>Provisioning</option>
              </select>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Engine</th>
                    <th>Environment</th>
                    <th>Status</th>
                    <th>Expires</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {resourceRows(project).map((row) => (
                    <tr key={row.id}>
                      <td>
                        <strong>{row.name}</strong>
                        <small className="preview-block">{row.id}</small>
                      </td>
                      <td>PostgreSQL 16</td>
                      <td>{project.envs[0]}</td>
                      <td>{status(row.state)}</td>
                      <td>{row.expires}</td>
                      <td>
                        {button("Connect")} {button("Extend")} {button("Delete")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <p className="field-hint">
            Credentials, lifecycle operations and provisioning are simulated in this preview.
          </p>
        </>
      ) : section === "activity" ? (
        <>
          <header className="page-heading">
            <div>
              <div className="eyebrow">PROJECT WORKSPACE / AUDIT TRAIL</div>
              <h1>Activity</h1>
              <p>Recent resource and delivery events across {project.name}.</p>
            </div>
            {button("Refresh activity")}
          </header>
          <section className="panel">
            <div className="toolbar">
              <input className="search" placeholder="Filter activity…" />
              <select>
                <option>All event types</option>
                <option>Resource lifecycle</option>
                <option>Delivery</option>
                <option>Access</option>
              </select>
            </div>
            <div className="activity-list">
              {[
                "resource_created",
                "workflow_completed",
                "connection_retrieved",
                "lease_extended",
                "member_added",
                "resource_deleted",
                "deployment_succeeded",
              ].map((action, i) => (
                <div className="activity-row" key={action}>
                  <span className="activity-marker" />
                  <span className="activity-description">
                    <strong>{action.replaceAll("_", " ")}</strong>
                    <small>
                      {names[i % names.length]} · {project.name} · ref {`evt_${(1028 - i).toString()}`}
                    </small>
                  </span>
                  <time>{times[i % times.length]}</time>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : section === "integrations" ? (
        <>
          <header className="page-heading">
            <div>
              <div className="eyebrow">ADMINISTRATION / PROVIDERS</div>
              <h1>Integrations</h1>
              <p>Connected source control and delivery providers.</p>
            </div>
            {button("Connect integration")}
          </header>
          <div className="grid cols2">
            {[
              ["GitHub", "Source control · 3 repositories", "Connected", "GH"],
              ["Kubernetes", "Deployment environments · 3 clusters", "Connected", "K8s"],
              ["Terraform Cloud", "Infrastructure provisioning", "Available", "TF"],
            ].map(([name, description, state, icon]) => (
              <section className="panel" key={name}>
                <div className="project-title">
                  <div className="project-icon">{icon}</div>
                  <div>
                    <h2>{name}</h2>
                    <small>{description}</small>
                  </div>
                  {status(state)}
                </div>
                <p>Workspace: {project.name} · Last checked 4 minutes ago</p>
                {button(state === "Connected" ? "Manage connection" : "Connect")}
              </section>
            ))}
          </div>
        </>
      ) : section === "settings" ? (
        <>
          <header className="page-heading">
            <div>
              <div className="eyebrow">ADMINISTRATION / PROJECT</div>
              <h1>Project settings</h1>
              <p>Project metadata, members, and environments.</p>
            </div>
            {button("Save changes")}
          </header>
          <section className="panel">
            <div className="eyebrow">PROJECT DETAILS</div>
            <h2>{project.name}</h2>
            <div className="grid cols2">
              <label>
                Project name
                <input defaultValue={project.name} />
              </label>
              <label>
                Owning team
                <input defaultValue={project.team} />
              </label>
            </div>
            <h2 className="preview-section-heading">Environments</h2>
            <div className="preview-chip-list">
              {project.envs.map((env) => (
                <span className="tag" key={env}>
                  {env}
                </span>
              ))}
            </div>
          </section>
          <section className="panel overview-list">
            <header className="panel-heading">
              <div>
                <div className="eyebrow">ACCESS CONTROL</div>
                <h2>Project members</h2>
              </div>
              {button("Add member")}
            </header>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Username</th>
                    <th>Role</th>
                    <th>Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {names.map((name, i) => (
                    <tr key={name}>
                      <td>{name}</td>
                      <td>{name.toLowerCase().replaceAll(" ", ".")}</td>
                      <td>{["Admin", "Editor", "Viewer", "Editor"][i]}</td>
                      <td>{["Jan 8, 2025", "Feb 14, 2025", "Mar 2, 2025", "Apr 19, 2025"][i]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <>
          <header className="page-heading">
            <div>
              <div className="eyebrow">ACCOUNT / PROFILE</div>
              <h1>My account</h1>
              <p>Profile, active sessions, API tokens and recent security events.</p>
            </div>
            {button("Update profile")}
          </header>
          <div className="grid cols2">
            <section className="panel">
              <div className="eyebrow">PROFILE</div>
              <h2>Nicolai Ibrahim</h2>
              <p>Username: nicolaibrahim</p>
              <p>Role: Platform administrator</p>
              {button("Edit profile")}
            </section>
            <section className="panel">
              <div className="eyebrow">SECURITY</div>
              <h2>Active sessions</h2>
              <p>This browser · Current session</p>
              <small>Last active just now · Expires in 7 days</small>
              <hr />
              <p>Password last changed 38 days ago</p>
              {button("Change password")}
            </section>
            <section className="panel">
              <div className="eyebrow">API TOKENS</div>
              <h2>Personal access tokens</h2>
              <p>ci-preview · Read only · Expires in 21 days</p>
              <p>local-development · Resources read/write · Expires in 60 days</p>
              {button("Create token")}
            </section>
            <section className="panel">
              <div className="eyebrow">SECURITY HISTORY</div>
              <h2>Recent events</h2>
              <p>Successful sign in · Today, 09:42</p>
              <p>API token created · Yesterday, 14:08</p>
              <p>Password updated · 38 days ago</p>
            </section>
          </div>
        </>
      )}
    </PreviewFrame>
  );
}
