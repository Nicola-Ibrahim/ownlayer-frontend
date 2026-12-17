import type { Environment, ManagedDeployment, ManagedDeploymentLogs } from "@/lib/api/contracts";
import { StatusBadge, statusBadgeVariant } from "@/components/ui/status-badge";

function safeEndpoint(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

export function DeploymentHistory({
  deployments,
  environments,
  logs,
  selectedDeploymentId,
  busy,
  canMutate,
  onShowLogs,
  onPromote,
}: {
  deployments: ManagedDeployment[];
  environments: Environment[];
  logs: ManagedDeploymentLogs | null;
  selectedDeploymentId: string;
  busy: boolean;
  canMutate: boolean;
  onShowLogs: (deploymentId: string) => void;
  onPromote: (deployment: ManagedDeployment) => void;
}) {
  return (
    <>
      {deployments.length ? (
        <div className="table-scroll" id="managed-deployments">
          <table>
            <thead>
              <tr>
                <th>Deployment</th>
                <th>Environment</th>
                <th>Status</th>
                <th>Source</th>
                <th>Endpoint</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {deployments.map((deployment) => {
                const environment = environments.find((item) => item.id === deployment.environment_id);
                const endpoint = deployment.endpoint ? safeEndpoint(deployment.endpoint) : null;
                return (
                  <tr key={deployment.id}>
                    <td className="mono">
                      {deployment.id.slice(0, 8)} · gen {deployment.generation}
                    </td>
                    <td>{environment?.name ?? deployment.environment_id.slice(0, 8)}</td>
                    <td>
                      <StatusBadge variant="resource" status={statusBadgeVariant(deployment.status)}>
                        {deployment.status}
                      </StatusBadge>
                    </td>
                    <td className="mono">{deployment.source_commit_sha.slice(0, 12)}</td>
                    <td>
                      {endpoint ? (
                        <a href={endpoint} target="_blank" rel="noreferrer">
                          Open endpoint ↗
                        </a>
                      ) : deployment.endpoint ? (
                        "Invalid endpoint"
                      ) : (
                        (deployment.failure_code ?? "—")
                      )}
                    </td>
                    <td>
                      <div className="actions">
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => onShowLogs(deployment.id)}
                        >
                          Logs
                        </button>
                        {environment?.name === "development" && deployment.status === "ready" && (
                          <button
                            className="secondary-button"
                            type="button"
                            disabled={busy || !canMutate}
                            onClick={() => onPromote(deployment)}
                          >
                            Promote
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty-state">No Ownlayer managed deployments are recorded for this repository.</p>
      )}
      {logs && (
        <section aria-label="Deployment logs">
          <h3>
            Deployment logs · {selectedDeploymentId.slice(0, 8)} · generation {logs.generation}
          </h3>
          <pre className="log-output">{logs.content || "No deployment output is available."}</pre>
        </section>
      )}
    </>
  );
}
