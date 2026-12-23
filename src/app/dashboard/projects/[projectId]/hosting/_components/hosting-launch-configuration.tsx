import { buttonClassName } from "@/components/ui/button";
import { requestFormClassName } from "@/components/ui/form-layout";
import type { FormEvent } from "react";
import type { ConfigurationPullRequestStatus } from "@/lib/api/hosting";
import type { ProjectOnboarding } from "@/lib/api/repositories";

export function HostingLaunchConfiguration({
  onboarding,
  stage,
  pullRequest,
  deliveryStep,
  deliveryConfigured,
  canManage,
  busy,
  reviewerIds,
  onReviewerIdsChange,
  onPublish,
  onRefreshReview,
  onAccept,
  onConfigureDelivery,
}: {
  onboarding: ProjectOnboarding | null;
  stage: ProjectOnboarding["stage"];
  pullRequest: ConfigurationPullRequestStatus | null;
  deliveryStep: boolean;
  deliveryConfigured: boolean;
  canManage: boolean;
  busy: boolean;
  reviewerIds: string;
  onReviewerIdsChange: (value: string) => void;
  onPublish: () => void;
  onRefreshReview: () => void;
  onAccept: () => void;
  onConfigureDelivery: () => void;
}) {
  function submitDelivery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onConfigureDelivery();
  }

  return (
    <>
      <section
        id="hosting-step-launch"
        className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5 m-0 max-w-[860px] scroll-mt-6"
        aria-labelledby="configuration-title"
      >
        <header className="flex items-center justify-between gap-3 mb-[17px]">
          <div>
            <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
              STEP 5 / LAUNCH
            </div>
            <h2 className="m-0" id="configuration-title">
              Configuration pull request
            </h2>
            <p className="m-0 mt-1 text-xs text-ownlayer-muted">
              Ownlayer creates a pull request in your connected repository. Review and merge it in GitHub;
              deployment configuration is not applied automatically.
            </p>
          </div>
        </header>
        {onboarding?.configuration_pull_request_url && (
          <p>
            <a href={onboarding.configuration_pull_request_url} target="_blank" rel="noreferrer">
              Open configuration pull request ↗
            </a>
          </p>
        )}
        {stage === "blueprint_selected" && (
          <button className={buttonClassName("primary")} disabled={busy || !canManage} onClick={onPublish}>
            {busy ? "Publishing…" : "Create configuration pull request"}
          </button>
        )}
        {["configuration_proposed", "configuration_accepted", "delivery_configured"].includes(stage) && (
          <div className={requestFormClassName("max-w-[500px]")}>
            <button className={buttonClassName("secondary")} disabled={busy} onClick={onRefreshReview}>
              {busy ? "Checking…" : "Refresh GitHub review status"}
            </button>
            {pullRequest && (
              <>
                <p role="status">
                  Pull request #{pullRequest.pull_request_number} ·{" "}
                  {pullRequest.merged ? "Merged" : pullRequest.state} · {pullRequest.approved_review_count}{" "}
                  approvals ·{" "}
                  {pullRequest.current_proposal_revision ? "Current proposal" : "Proposal changed"}
                </p>
                <dl className="mt-[14px] grid min-w-0 gap-[10px] border-t border-ownlayer-border pt-[14px] [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&>div]:text-xs [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:[overflow-wrap:anywhere] [&_dd]:text-right">
                  <div>
                    <dt>Branch</dt>
                    <dd className="mono">{pullRequest.head_branch}</dd>
                  </div>
                  <div>
                    <dt>Current commit</dt>
                    <dd className="mono">{pullRequest.head_commit_sha}</dd>
                  </div>
                  <div>
                    <dt>Updated</dt>
                    <dd>
                      <time dateTime={pullRequest.updated_at}>
                        {new Date(pullRequest.updated_at).toLocaleString()}
                      </time>
                    </dd>
                  </div>
                </dl>
              </>
            )}
            {stage === "configuration_proposed" && (
              <button
                className={buttonClassName("primary")}
                disabled={
                  busy || !pullRequest?.merged || !pullRequest.current_proposal_revision || !canManage
                }
                onClick={onAccept}
              >
                Accept merged configuration
              </button>
            )}
          </div>
        )}
      </section>
      {deliveryStep && (
        <section
          id="hosting-delivery-status"
          className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5 m-0 max-w-[860px] scroll-mt-6"
          aria-labelledby="delivery-title"
        >
          <header className="flex items-center justify-between gap-3 mb-[17px]">
            <div>
              <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
                STEP 5 / DELIVERY
              </div>
              <h2 className="m-0" id="delivery-title">
                Configure GitHub environments
              </h2>
              <p className="m-0 mt-1 text-xs text-ownlayer-muted">
                After the configuration pull request is merged, Ownlayer configures development and production
                environments. Production delivery requires at least one reviewer.
              </p>
            </div>
          </header>
          {deliveryConfigured ? (
            <>
              <p className="inline-flex items-center gap-[5px] rounded-[5px] border border-ownlayer-border px-[7px] py-[3px] text-[10px] whitespace-nowrap text-ownlayer-muted">
                GitHub delivery environments configured
              </p>
              <dl className="mt-[14px] grid min-w-0 gap-[10px] border-t border-ownlayer-border pt-[14px] [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&>div]:text-xs [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:[overflow-wrap:anywhere] [&_dd]:text-right">
                <div>
                  <dt>Development server preparation</dt>
                  <dd>
                    {onboarding?.development_server_configuration_status?.replaceAll("_", " ") ??
                      "Not reported"}
                  </dd>
                </div>
                <div>
                  <dt>Production server preparation</dt>
                  <dd>
                    {onboarding?.production_server_configuration_status?.replaceAll("_", " ") ??
                      "Not reported"}
                  </dd>
                </div>
                {onboarding?.development_server_configuration_operation_id && (
                  <div>
                    <dt>Development operation</dt>
                    <dd className="mono">{onboarding.development_server_configuration_operation_id}</dd>
                  </div>
                )}
                {onboarding?.production_server_configuration_operation_id && (
                  <div>
                    <dt>Production operation</dt>
                    <dd className="mono">{onboarding.production_server_configuration_operation_id}</dd>
                  </div>
                )}
              </dl>
            </>
          ) : (
            <form className={requestFormClassName("max-w-[500px]")} onSubmit={submitDelivery}>
              <label>
                Production GitHub reviewer account IDs
                <input
                  required
                  value={reviewerIds}
                  onChange={(event) => onReviewerIdsChange(event.target.value)}
                  placeholder="12345678, 87654321"
                />
              </label>
              <span className="field-hint">
                Enter GitHub numeric account IDs separated by commas. Reviewer lookup is not available here.
              </span>
              <button
                className={buttonClassName("primary")}
                disabled={busy || !canManage || stage !== "configuration_accepted"}
              >
                {busy ? "Configuring…" : "Configure delivery environments"}
              </button>
            </form>
          )}
        </section>
      )}
    </>
  );
}
