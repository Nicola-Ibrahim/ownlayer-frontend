import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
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
        <div className="w-full max-w-full overflow-x-auto overscroll-x-contain" id="managed-deployments">
          <table className="w-full border-collapse text-left whitespace-nowrap [&_th]:border-b [&_th]:border-ownlayer-border [&_th]:bg-ownlayer-surface [&_th]:px-[13px] [&_th]:py-[11px] [&_th]:text-[11px] [&_th]:font-[550] [&_th]:text-ownlayer-muted [&_td]:border-b [&_td]:border-ownlayer-border [&_td]:px-[13px] [&_td]:py-[11px] [&_td]:text-xs [&_tbody_tr:hover_td]:bg-ownlayer-surface-hover/65">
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
                          className={buttonClassName("secondary")}
                          type="button"
                          onClick={() => onShowLogs(deployment.id)}
                        >
                          Logs
                        </button>
                        {environment?.name === "development" && deployment.status === "ready" && (
                          <button
                            className={buttonClassName("secondary")}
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
        <EmptyState>No Ownlayer managed deployments are recorded for this repository.</EmptyState>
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
