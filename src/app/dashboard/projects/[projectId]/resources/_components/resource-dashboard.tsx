"use client";

import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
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
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10 resource-dashboard grid gap-4">
      <header className="flex items-start justify-between gap-[18px] max-[740px]:flex-wrap [&>div>h1]:mb-[7px] [&>div>h1]:text-[29px] [&>div>h1]:font-semibold [&>div>h1]:leading-[35px] [&>div>p]:m-0 [&>div>p]:max-w-[660px] [&>div>p]:text-[13px] [&>div>p]:text-ownlayer-muted mb-0 [&>div>h1]:mb-[7px] [&>div>p]:text-sm [&>div>p]:leading-[22px]">
        <div>
          <h1>Temporary resources</h1>
          <p>Request approved development databases and track their lifecycle.</p>
        </div>
      </header>
      <div className="grid min-w-0 grid-cols-[minmax(0,2fr)_minmax(250px,0.98fr)] items-start gap-6 max-[900px]:grid-cols-1">
        <ResourceProvisioningForm
          options={options}
          catalogError={catalogError}
          rememberOperation={rememberOperation}
          refresh={refresh}
        />
        <aside className="grid min-w-0 content-start gap-4">
          <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none m-0 min-w-0 p-6 max-[680px]:p-4">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="m-0 text-[17px] leading-[22px]">Active resources</h2>
              </div>
            </div>
            {resourceError && (
              <p
                role="alert"
                className="mb-[9px] rounded-[5px] border border-ownlayer-border bg-ownlayer-danger-subtle px-[11px] py-[9px] text-[11px] text-ownlayer-danger wrap-anywhere"
              >
                Resources unavailable: {resourceError}{" "}
                <button type="button" onClick={() => void refresh()}>
                  Retry
                </button>
              </p>
            )}
            {loading && resources.length === 0 && <p role="status">Loading resources…</p>}
            {!loading && !resourceError && resources.length === 0 && (
              <EmptyState>
                No resources yet. Requested resources will appear with their status and expiry.
              </EmptyState>
            )}
            <div className="grid min-w-0 gap-3">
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
              <button className={buttonClassName("secondary")} type="button" onClick={() => void loadMore()}>
                Load more resources
              </button>
            )}
            {error && <p role="status">{error}</p>}
          </section>
          <section
            className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5 m-0 px-6 py-[18px] [&>h2]:m-0 [&>h2]:text-[17px] [&>p]:mt-2 [&>p]:text-xs [&>p]:leading-[18px] [&>p]:text-ownlayer-muted"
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
