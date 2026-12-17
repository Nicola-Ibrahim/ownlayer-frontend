import type { Build, BuildLogs } from "@/lib/api/contracts";
import { StatusBadge, statusBadgeVariant } from "@/components/ui/status-badge";

export function BuildHistory({
  builds,
  logs,
  canMutate,
  busy,
  onShowLogs,
  onRetry,
  onCancel,
}: {
  builds: Build[];
  logs: BuildLogs | null;
  canMutate: boolean;
  busy: boolean;
  onShowLogs: (buildId: string) => void;
  onRetry: (build: Build) => void;
  onCancel: (build: Build) => void;
}) {
  return (
    <>
      {builds.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Build</th>
                <th>Status</th>
                <th>Source revision</th>
                <th>Execution</th>
                <th>Artifact</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {builds.map((build) => (
                <tr key={build.id}>
                  <td className="mono">
                    {build.id.slice(0, 8)} · gen {build.generation}
                  </td>
                  <td>
                    <StatusBadge variant="resource" status={statusBadgeVariant(build.status)}>
                      {build.status}
                    </StatusBadge>
                  </td>
                  <td className="mono">{build.source_commit_sha.slice(0, 12)}</td>
                  <td>
                    {build.execution_strategy === "hub_managed"
                      ? "Ownlayer managed"
                      : "Customer GitHub Actions"}
                  </td>
                  <td className="mono">{build.artifact_digest ?? "—"}</td>
                  <td>
                    <div className="actions">
                      <button className="secondary-button" type="button" onClick={() => onShowLogs(build.id)}>
                        Logs
                      </button>
                      {(build.status === "failed" || build.status === "cancelled") && canMutate && (
                        <button
                          className="secondary-button"
                          type="button"
                          disabled={busy}
                          onClick={() => onRetry(build)}
                        >
                          Retry
                        </button>
                      )}
                      {(build.status === "queued" || build.status === "running") && canMutate && (
                        <button
                          className="secondary-button"
                          type="button"
                          disabled={busy}
                          onClick={() => onCancel(build)}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty-state">
          No builds yet. Queue a build to create an immutable artifact from a resolved source revision.
        </p>
      )}
      {logs && (
        <section aria-label="Build logs">
          <h3>Build logs · generation {logs.generation}</h3>
          <pre className="log-output">{logs.content || "No build output is available."}</pre>
        </section>
      )}
    </>
  );
}
