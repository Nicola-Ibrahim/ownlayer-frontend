"use client";

import Link from "next/link";
import { FormEvent, KeyboardEvent, useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api/client";
import { useWorkspace } from "./session";

type Repo = { id: string; slug: string; web_url: string; default_branch: string; provider: string };
type Connector = { id: string; provider: string; account: string; connected_at: string };
type Available = { provider_repository_id: string; slug: string; web_url: string; default_branch: string; private: boolean };
type Workflow = { id: string; name: string; state: string; html_url: string };
type Run = { id: string; workflow_name: string; status: string; conclusion: string | null; event: string; branch: string; commit_sha: string; web_url: string; created_at: string };
type Deployment = { id: string; environment: string; state: string; ref: string; commit_sha: string; web_url: string | null; created_at: string };
type DeliveryTab = "workflows" | "runs" | "deployments";

export function ProjectArea({ section }: { section: string }) {
  const { project } = useWorkspace();
  const id = project?.project_id ?? "";
  const [repos, setRepos] = useState<Repo[]>([]);
  const [connectors, setConnectors] = useState<Connector[]>([]);
  const [available, setAvailable] = useState<Record<string, Available[]>>({});
  const [discoveryLoaded, setDiscoveryLoaded] = useState<Record<string, boolean>>({});
  const [discoveryLoading, setDiscoveryLoading] = useState("");
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [selectedRepo, setSelectedRepo] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [token, setToken] = useState("");
  const [selectedConnector, setSelectedConnector] = useState("");
  const [workflowId, setWorkflowId] = useState("");
  const [branch, setBranch] = useState("");
  const [inputsText, setInputsText] = useState("{}");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deliveryLoading, setDeliveryLoading] = useState(false);
  const [deliveryTab, setDeliveryTab] = useState<DeliveryTab>("runs");
  const [repositoryQuery, setRepositoryQuery] = useState("");
  const filteredRepos = useMemo(() => repos.filter((repo) => `${repo.slug} ${repo.provider} ${repo.default_branch}`.toLowerCase().includes(repositoryQuery.toLowerCase())), [repos, repositoryQuery]);

  const refreshRepos = useCallback(async () => {
    const data = await api<Repo[]>(`projects/${id}/repositories`);
    setRepos(data);
    if (selectedRepo && !data.some((repo) => repo.id === selectedRepo)) {
      setSelectedRepo(data[0]?.id ?? "");
      setBranch(data[0]?.default_branch ?? "");
    } else if (!selectedRepo && data[0]) {
      setSelectedRepo(data[0].id);
      setBranch(data[0].default_branch);
    }
    return data;
  }, [id, selectedRepo]);

  const refreshIntegrations = useCallback(async () => {
    setConnectors(await api<Connector[]>(`projects/${id}/connectors`));
  }, [id]);

  const refreshDelivery = useCallback(async (repoId: string) => {
    if (!repoId) return;
    setDeliveryLoading(true);
    const base = `projects/${id}/repositories/${repoId}`;
    const results = await Promise.allSettled([
      api<Workflow[]>(`${base}/workflows`),
      api<Run[]>(`${base}/workflow-runs`),
      api<Deployment[]>(`${base}/deployments`),
    ]);
    const [workflowResult, runResult, deploymentResult] = results;
    setWorkflows(workflowResult.status === "fulfilled" ? workflowResult.value : []);
    setRuns(runResult.status === "fulfilled" ? runResult.value : []);
    setDeployments(deploymentResult.status === "fulfilled" ? deploymentResult.value : []);
    setError(results.every((result) => result.status === "rejected")
      ? "Delivery data is unavailable for this repository."
      : results.some((result) => result.status === "rejected")
        ? "Some provider delivery data could not be loaded."
        : "");
    setDeliveryLoading(false);
    if (workflowResult.status === "fulfilled") {
      setWorkflowId((current) => workflowResult.value.some((workflow) => workflow.id === current)
        ? current
        : workflowResult.value[0]?.id ?? "");
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let live = true;
    setError("");
    setLoading(true);
    const load = async () => {
      try {
        if (section === "repositories" || section === "delivery") {
          const data = await api<Repo[]>(`projects/${id}/repositories`);
          if (live) {
            setRepos(data);
            setSelectedRepo((current) => {
              if (current && data.some((repo) => repo.id === current)) return current;
              const next = data[0];
              setBranch(next?.default_branch ?? "");
              return next?.id ?? "";
            });
          }
        }
        if (section === "integrations") {
          const data = await api<Connector[]>(`projects/${id}/connectors`);
          if (live) setConnectors(data);
        }
      } catch (cause) {
        if (live) setError(cause instanceof Error ? cause.message : "Unable to load project data");
      } finally {
        if (live) setLoading(false);
      }
    };
    void load();
    return () => { live = false; };
  }, [id, section]);

  useEffect(() => {
    if (section !== "delivery" || !selectedRepo) return;
    let live = true;
    void refreshDelivery(selectedRepo).catch((cause) => {
      if (live) setError(cause instanceof Error ? cause.message : "Unable to load delivery data");
    });
    return () => { live = false; };
  }, [section, selectedRepo, refreshDelivery]);

  async function act(work: () => Promise<unknown>, success: string, after?: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await work();
      if (after) await after();
      setNotice(success);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The action failed");
    } finally {
      setBusy(false);
    }
  }

  async function connectGithub(event: FormEvent) {
    event.preventDefault();
    const secret = token;
    setToken("");
    await act(() => api(`projects/${id}/connectors/github`, {
      method: "POST",
      body: JSON.stringify({ access_token: secret }),
    }), "GitHub connected.", refreshIntegrations);
  }

  async function discover(connector: Connector) {
    setSelectedConnector(connector.id);
    setDiscoveryLoading(connector.id);
    setError("");
    try {
      const rows = await api<Available[]>(`projects/${id}/connectors/${connector.id}/repositories/available`);
      setAvailable((value) => ({ ...value, [connector.id]: rows }));
      setDiscoveryLoaded((value) => ({ ...value, [connector.id]: true }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Repository discovery failed");
    } finally {
      setDiscoveryLoading("");
    }
  }

  async function dispatch(event: FormEvent) {
    event.preventDefault();
    if (!selectedRepo || !workflowId) return;
    let inputs: Record<string, string>;
    try {
      const parsed: unknown = JSON.parse(inputsText);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)
        || Object.values(parsed).some((value) => typeof value !== "string")
        || Object.keys(parsed).length > 20) {
        throw new Error("Inputs must be a JSON object with up to 20 string values.");
      }
      inputs = parsed as Record<string, string>;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Workflow inputs must be valid JSON.");
      return;
    }
    await act(() => api(`projects/${id}/repositories/${selectedRepo}/workflows/${workflowId}/dispatch`, {
      method: "POST",
      body: JSON.stringify({ branch, inputs }),
    }), "Workflow dispatch accepted by the provider. Run status will update when GitHub reports it.", () => refreshDelivery(selectedRepo));
  }

  function moveTab(event: KeyboardEvent<HTMLDivElement>) {
    const tabs: DeliveryTab[] = ["workflows", "runs", "deployments"];
    const index = tabs.indexOf(deliveryTab);
    const next = event.key === "ArrowRight" ? (index + 1) % tabs.length
      : event.key === "ArrowLeft" ? (index + tabs.length - 1) % tabs.length : -1;
    if (next >= 0) {
      event.preventDefault();
      setDeliveryTab(tabs[next]);
      document.getElementById(`delivery-tab-${tabs[next]}`)?.focus();
    }
  }

  const heading = section === "repositories" ? "Repositories"
    : section === "integrations" ? "Integrations"
      : section === "delivery" ? "Delivery" : "Project settings";
  const deliveryTabs: { id: DeliveryTab; label: string }[] = [
    { id: "workflows", label: "Workflows" }, { id: "runs", label: "Workflow runs" }, { id: "deployments", label: "Deployments" },
  ];

  return <div className="content-wrap">
    <header className="page-heading">
      <div><div className="eyebrow">{project?.name}</div><h1>{heading}</h1><p>{section === "delivery" ? "GitHub Actions workflows, runs, logs and deployment status." : section === "repositories" ? "Repositories connected to this project." : section === "integrations" ? "Manage the project’s GitHub connection and repository discovery." : "Project metadata and environment configuration."}</p></div>
      <div className="actions">{section === "repositories" && <Link className="primary-button" href={`/dashboard/projects/${id}/integrations`}>Connect repository</Link>}<button className="secondary-button" onClick={() => {
        setError("");
        if (section === "integrations") void refreshIntegrations().catch((cause) => setError(cause.message));
        else if (section === "delivery") void refreshDelivery(selectedRepo);
        else void refreshRepos().catch((cause) => setError(cause.message));
      }}>Refresh</button></div>
    </header>
    {error && <p className="alert error" role="alert">{error}</p>}
    {notice && <p className="alert success" role="status">{notice}</p>}

    {section === "repositories" && <section className="panel">
      <div className="panel-heading"><div><div className="eyebrow">GITHUB</div><h2>Connected repositories</h2></div></div>
      <div className="toolbar"><input className="search" type="search" aria-label="Search repositories" placeholder="Search repositories…" value={repositoryQuery} onChange={(event) => setRepositoryQuery(event.target.value)} /><small>Connected source repositories</small></div>
      {loading ? <p role="status">Loading repositories…</p> : filteredRepos.length ? <div className="table-scroll"><table><thead><tr><th>Repository</th><th>Provider</th><th>Default branch</th><th>Actions</th></tr></thead><tbody>{filteredRepos.map((repo) => <tr key={repo.id}>
        <td><Link href={`/dashboard/projects/${id}/repositories/${repo.id}`}>{repo.slug}</Link> · <a href={repo.web_url} target="_blank" rel="noreferrer">Provider ↗</a></td><td>{repo.provider}</td><td className="mono">{repo.default_branch}</td>
        <td><button className="secondary-button" disabled={busy} onClick={() => window.confirm(`Disconnect ${repo.slug} from this project?`) && void act(() => api(`projects/${id}/repositories/${repo.id}`, { method: "DELETE" }), "Repository disconnected.", async () => { await refreshRepos(); })}>Disconnect</button></td>
      </tr>)}</tbody></table></div> : <div className="empty-state">{repos.length ? "No repositories match your search." : "No repositories connected. Connect GitHub in Integrations to discover repositories."}</div>}
      <p><Link href={`/dashboard/projects/${id}/integrations`}>Manage integrations →</Link></p>
    </section>}

    {section === "integrations" && <>
      <section className="panel"><div className="panel-heading"><div><div className="eyebrow">PROVIDER ACCESS</div><h2>GitHub</h2></div></div>
        <form className="request-form" onSubmit={connectGithub}><label>GitHub access token<input type="password" autoComplete="off" value={token} onChange={(event) => setToken(event.target.value)} placeholder="Paste token for this connection" required /></label><small>Used only for the connection request. It is not stored in browser storage or shown again.</small><button className="primary-button" disabled={busy || !token}>Connect GitHub</button></form>
      </section>
      <section className="panel overview-list"><header className="panel-heading"><div><div className="eyebrow">CONNECTED ACCOUNTS</div><h2>Connections</h2></div></header>
        {loading ? <p role="status">Loading provider connections…</p> : connectors.length ? connectors.map((connector) => <div className="integration-row" key={connector.id}>
          <div><strong>{connector.provider} · {connector.account}</strong><small>Connected {new Date(connector.connected_at).toLocaleString()}</small></div>
          <button className="secondary-button" disabled={busy} onClick={() => window.confirm(`Disconnect ${connector.account}? Connected repositories may prevent this operation.`) && void act(() => api(`projects/${id}/connectors/${connector.id}`, { method: "DELETE" }), "Connection removed.", refreshIntegrations)}>Disconnect</button>
          <button className="secondary-button" onClick={() => void discover(connector)} aria-expanded={selectedConnector === connector.id}>Discover repositories</button>
          {selectedConnector === connector.id && <div className="available-repos">{discoveryLoading === connector.id ? <p role="status">Checking GitHub repositories…</p> : (available[connector.id] ?? []).length ? available[connector.id].map((repo) => <div key={repo.provider_repository_id}>
            <span>{repo.slug} <small>{repo.private ? "Private" : "Public"} · {repo.default_branch}</small></span>
            <button className="secondary-button" disabled={busy} onClick={() => void act(() => api(`projects/${id}/repositories`, { method: "POST", body: JSON.stringify({ connector_id: connector.id, provider_repository_id: repo.provider_repository_id }) }), "Repository connected.", async () => { await refreshRepos(); })}>Connect repository</button>
          </div>) : discoveryLoaded[connector.id] ? <p className="empty-state">No additional repositories are available.</p> : null}</div>}
        </div>) : <div className="empty-state">No GitHub connection for this project.</div>}
      </section>
    </>}

    {section === "delivery" && <>
      <section className="panel">
        <div className="panel-heading"><div><div className="eyebrow">GITHUB ACTIONS</div><h2>Repository delivery</h2></div></div>
        {loading && !repos.length ? <p role="status">Loading repositories…</p> : !repos.length ? <p className="empty-state">Connect a repository before viewing delivery data.</p> : <label>Repository<select value={selectedRepo} onChange={(event) => {
          const repoId = event.target.value;
          setSelectedRepo(repoId);
          setBranch(repos.find((repo) => repo.id === repoId)?.default_branch ?? "");
          setWorkflows([]); setRuns([]); setDeployments([]); setError("");
        }}><option value="">Select repository</option>{repos.map((repo) => <option value={repo.id} key={repo.id}>{repo.slug}</option>)}</select></label>}
        {repos.length > 0 && <div className="tabs" role="tablist" aria-label="Delivery views" onKeyDown={moveTab}>
          {deliveryTabs.map((tab) => <button key={tab.id} id={`delivery-tab-${tab.id}`} type="button" role="tab" aria-selected={deliveryTab === tab.id} aria-controls={`delivery-panel-${tab.id}`} tabIndex={deliveryTab === tab.id ? 0 : -1} className={deliveryTab === tab.id ? "active" : ""} onClick={() => setDeliveryTab(tab.id)}>{tab.label}</button>)}
        </div>}
        {repos.length > 0 && <div id={`delivery-panel-${deliveryTab}`} role="tabpanel" aria-labelledby={`delivery-tab-${deliveryTab}`} tabIndex={0}>
          {deliveryLoading ? <p role="status">Loading provider delivery data…</p> : deliveryTab === "workflows" && <>
            {workflows.length ? <div className="table-scroll"><table><thead><tr><th>Workflow</th><th>State</th><th>Provider</th></tr></thead><tbody>{workflows.map((workflow) => <tr key={workflow.id}><td>{workflow.name}</td><td>{workflow.state}</td><td><a href={workflow.html_url} target="_blank" rel="noreferrer">Open ↗</a></td></tr>)}</tbody></table></div> : <p className="empty-state">No workflows were returned for this repository.</p>}
            <div className="workflow-dispatch"><h3>Dispatch workflow</h3><form className="request-form" onSubmit={dispatch}>
              <label>Workflow<select value={workflowId} onChange={(event) => setWorkflowId(event.target.value)}><option value="">Select workflow</option>{workflows.map((workflow) => <option value={workflow.id} key={workflow.id}>{workflow.name} · {workflow.state}</option>)}</select></label>
              <label>Branch<input value={branch} onChange={(event) => setBranch(event.target.value)} required /></label>
              <label>Inputs (JSON object)<textarea rows={4} value={inputsText} onChange={(event) => setInputsText(event.target.value)} aria-describedby="workflow-input-hint" /></label>
              <small id="workflow-input-hint">Use up to 20 string values, matching the workflow’s input names.</small>
              <button className="primary-button" disabled={busy || !workflowId}>Dispatch workflow</button>
            </form></div>
          </>}
          {!deliveryLoading && deliveryTab === "runs" && (runs.length ? <div className="table-scroll"><table><thead><tr><th>Workflow</th><th>Status</th><th>Branch</th><th>Commit</th><th>Created</th><th>Provider</th></tr></thead><tbody>{runs.map((run) => <tr key={run.id}>
            <td><Link href={`/dashboard/projects/${id}/delivery/${selectedRepo}/runs/${run.id}`}>{run.workflow_name}</Link></td><td><span className={`status ${run.conclusion === "success" ? "status-green" : run.conclusion === "failure" ? "status-red" : "status-blue"}`}>{run.status}{run.conclusion ? ` · ${run.conclusion}` : ""}</span></td><td>{run.branch}</td><td className="mono">{run.commit_sha.slice(0, 8)}</td><td>{new Date(run.created_at).toLocaleString()}</td><td><a href={run.web_url} target="_blank" rel="noreferrer">Open ↗</a></td>
          </tr>)}</tbody></table></div> : <p className="empty-state">No workflow runs to show.</p>)}
          {!deliveryLoading && deliveryTab === "deployments" && (deployments.length ? <div className="table-scroll"><table><thead><tr><th>Environment</th><th>Status</th><th>Ref</th><th>Commit</th><th>Created</th><th>Provider</th></tr></thead><tbody>{deployments.map((deployment) => <tr key={deployment.id}><td>{deployment.environment}</td><td>{deployment.state}</td><td>{deployment.ref}</td><td className="mono">{deployment.commit_sha.slice(0, 8)}</td><td>{new Date(deployment.created_at).toLocaleString()}</td><td>{deployment.web_url ? <a href={deployment.web_url} target="_blank" rel="noreferrer">Open ↗</a> : "—"}</td></tr>)}</tbody></table></div> : <p className="empty-state">No deployments reported for this repository.</p>)}
        </div>}
      </section>
    </>}
  </div>;
}
