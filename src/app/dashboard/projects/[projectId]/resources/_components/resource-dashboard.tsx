"use client";
import "./resource-presentation.css";
import { useCurrentMinute } from "@/components/ui/use-current-minute";
import { useWorkspace } from "@/providers/workspace-provider";
import { ResourceProvisioningForm } from "./resource-provisioning-form";
import { ResourceCard } from "./resource-card";
import { useResources } from "./use-resources";
export function ResourceDashboard() {
  const { project } = useWorkspace();
  const now = useCurrentMinute();
  const {
    resources,
    options,
    operations,
    streamStates,
    error,
    resourceError,
    catalogError,
    after,
    loading,
    refresh,
    loadMore,
    rememberOperation,
    retryStream,
  } = useResources();
  return (
    <div className="content-wrap resource-dashboard grid gap-4">
      <header className="page-heading mb-0 [&>div>h1]:mb-[7px] [&>div>p]:text-sm [&>div>p]:leading-[22px]">
        <div>
          <h1>Temporary resources</h1>
          <p>Request approved development databases and track their lifecycle.</p>
        </div>
      </header>
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(250px,0.98fr)] items-start gap-6 max-[900px]:grid-cols-1">
        <ResourceProvisioningForm
          options={options}
          catalogError={catalogError}
          rememberOperation={rememberOperation}
          refresh={refresh}
        />
        <aside className="grid min-w-0 content-start gap-4">
          <section className="panel m-0 min-w-0 p-6 max-[680px]:p-4">
            <div className="panel-heading mb-4">
              <div>
                <h2 className="m-0 text-[17px] leading-[22px]">Active resources</h2>
              </div>
            </div>
            {resourceError && (
              <p role="alert" className="failure-line">
                Resources unavailable: {resourceError}{" "}
                <button type="button" onClick={() => void refresh()}>
                  Retry
                </button>
              </p>
            )}
            {loading && resources.length === 0 && <p role="status">Loading resources…</p>}
            {!loading && !resourceError && resources.length === 0 && (
              <p className="empty-state">
                No resources yet. Requested resources will appear with their status and expiry.
              </p>
            )}
            <div className="grid gap-3">
              {resources.map((resource) => {
                const operation = operations[resource.id];
                return (
                  <ResourceCard
                    key={resource.id}
                    projectId={project?.project_id ?? ""}
                    now={now}
                    resource={resource}
                    environmentName={
                      project?.environments.find((item) => item.id === resource.environment_id)?.name ??
                      "Environment"
                    }
                    operation={operation}
                    streamState={operation ? streamStates[operation.id] : undefined}
                    onRetryStream={retryStream}
                  />
                );
              })}
            </div>
            {after && (
              <button className="secondary-button" type="button" onClick={() => void loadMore()}>
                Load more resources
              </button>
            )}
            {error && <p role="status">{error}</p>}
          </section>
          <section
            className="panel m-0 px-6 py-[18px] [&>h2]:m-0 [&>h2]:text-[17px] [&>p]:mt-2 [&>p]:text-xs [&>p]:leading-[18px] [&>p]:text-ownlayer-muted"
            aria-labelledby="lease-policy-title"
          >
            <h2 id="lease-policy-title">Lease policy</h2>
            <p>Choose a permitted lifetime. You can extend a ready resource within the catalog limit.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
