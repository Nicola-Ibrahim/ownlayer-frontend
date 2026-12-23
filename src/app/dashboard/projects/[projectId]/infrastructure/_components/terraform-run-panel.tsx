import { buttonClassName } from "@/components/ui/button";
import type { TerraformRun, TerraformStack } from "@/lib/api/terraform";
import { formatTerraformDate, terraformRunLabel } from "./terraform-presentation";

export function TerraformRunPanel({
  mode,
  stack,
  run,
  costAcknowledged,
  busy,
  loading,
  onCostAcknowledged,
  onApprove,
  onRefresh,
  onBack,
}: {
  mode: "review" | "apply";
  stack: TerraformStack;
  run: TerraformRun;
  costAcknowledged: boolean;
  busy: boolean;
  loading: boolean;
  onCostAcknowledged: (acknowledged: boolean) => void;
  onApprove: () => void;
  onRefresh: () => void;
  onBack: () => void;
}) {
  if (mode === "review") {
    const digest = run.plan_digest ?? "";
    return (
      <article className="grid min-w-0 content-start gap-[14px] rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4">
        <div>
          <h2 className="mb-1 text-[18px] font-semibold leading-[1.35]">Sanitized plan summary</h2>
          <p className="mb-0 text-[13px] leading-[1.35] text-ownlayer-muted">
            Review the plan for the exact registered stack before approving changes.
          </p>
        </div>
        <div className="flex min-h-8 items-center justify-between gap-3">
          <h3 className="mb-0 text-[17px] font-semibold leading-[1.35]">{stack.name}</h3>
          <span className="inline-flex h-8 min-w-[132px] items-center rounded-[6px] bg-ownlayer-success-subtle px-2 text-[12px] font-medium text-ownlayer-success">
            ✓ Planned
          </span>
        </div>
        <ul className="m-0 grid min-w-0 list-none gap-2 rounded-[12px] border border-ownlayer-border bg-ownlayer-surface-subtle p-4">
          {(run.plan_summary ?? []).map((line, index) => {
            const createsResource = line.startsWith("Create ");
            return (
              <li
                className="flex min-h-[30px] items-center gap-3 text-[14px] leading-[1.35]"
                key={`${run.run_id}-${index}`}
              >
                {createsResource ? (
                  <span className="inline-flex h-[30px] min-w-[76px] items-center justify-center rounded-[6px] bg-ownlayer-success-subtle px-2 text-[12px] font-medium text-ownlayer-success">
                    Create
                  </span>
                ) : (
                  <span className="text-[13px] text-ownlayer-muted">Plan</span>
                )}
                <span>{createsResource ? line.slice("Create ".length) : line}</span>
              </li>
            );
          })}
        </ul>
        <label className="grid min-w-0 gap-[6px] text-[13px] font-medium leading-[1.35]">
          Plan digest
          <input
            className="h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 text-[14px] font-normal text-ownlayer-text"
            readOnly
            aria-label="Plan digest (shortened)"
            title={digest}
            value={digest ? `sha256:${digest.slice(0, 4)}…${digest.slice(-4)}` : "Not reported"}
          />
          <small className="text-[12px] font-normal leading-[1.35] text-ownlayer-muted">
            Approval is bound to the exact digest.
          </small>
        </label>
        <div className="rounded-[8px] bg-ownlayer-warning-subtle p-[14px] text-[13px] leading-[1.35] text-ownlayer-text">
          <strong className="mb-1.5 block text-ownlayer-warning">AWS charges will apply</strong>
          No price estimate is available. Review AWS pricing and the plan before approval.
        </div>
        <label className="flex min-h-8 items-center gap-3 text-[14px] font-medium">
          <input
            className="size-7 shrink-0 accent-ownlayer-success"
            type="checkbox"
            checked={costAcknowledged}
            onChange={(event) => onCostAcknowledged(event.target.checked)}
          />
          I acknowledge AWS charges may apply.
        </label>
        <div className="flex flex-wrap gap-3">
          <button
            className={buttonClassName("primary", "h-11 w-[192px]")}
            type="button"
            disabled={busy || !digest || !costAcknowledged}
            onClick={onApprove}
          >
            {busy ? "Applying…" : "Approve and apply"}
          </button>
          <button className={buttonClassName("secondary", "h-11 w-[106px]")} type="button" onClick={onBack}>
            Back
          </button>
        </div>
      </article>
    );
  }

  const isFailure = run.status === "failed" || run.status === "stale";
  const stateTone = isFailure
    ? "bg-ownlayer-danger-subtle text-ownlayer-danger"
    : run.status === "succeeded"
      ? "bg-ownlayer-success-subtle text-ownlayer-success"
      : "bg-ownlayer-info-subtle text-ownlayer-info";
  const summaryTone = isFailure
    ? "bg-ownlayer-danger-subtle"
    : run.status === "succeeded"
      ? "bg-ownlayer-success-subtle"
      : "bg-ownlayer-info-subtle";
  const titleTone = isFailure
    ? "text-ownlayer-danger"
    : run.status === "succeeded"
      ? "text-ownlayer-success"
      : "text-ownlayer-info";

  return (
    <article className="grid min-w-0 content-start gap-[14px] rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4">
      <div>
        <h2 className="mb-1 text-[18px] font-semibold leading-[1.35]">Apply operation</h2>
        <p className="mb-0 text-[13px] leading-[1.35] text-ownlayer-muted">
          The cloud provider operation is in progress. Follow the status reported by Ownlayer.
        </p>
      </div>
      <span
        className={`inline-flex h-8 min-w-[148px] items-center rounded-[6px] px-2 text-[12px] font-medium ${stateTone}`}
      >
        {run.status === "applying" || run.status === "approved"
          ? `↻ ${terraformRunLabel(run.status)}`
          : terraformRunLabel(run.status)}
      </span>
      <dl className="m-0 grid min-w-0 gap-2 [&>div]:grid [&>div]:grid-cols-[180px_minmax(0,1fr)] [&>div]:gap-3 [&_dt]:text-[13px] [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:text-[14px] [&_dd]:font-medium">
        <div>
          <dt>Stack</dt>
          <dd>{stack.name}</dd>
        </div>
        <div>
          <dt>Run status</dt>
          <dd>{terraformRunLabel(run.status)}</dd>
        </div>
        <div>
          <dt>Reviewed plan</dt>
          <dd>{run.approved_at && run.plan_digest ? "Digest confirmed" : "Not reported"}</dd>
        </div>
        <div>
          <dt>Last update</dt>
          <dd>
            <time dateTime={run.updated_at}>{formatTerraformDate(run.updated_at)}</time>
          </dd>
        </div>
      </dl>
      {run.error_code && (
        <p className="mb-0 text-[13px] text-ownlayer-danger" role="status">
          Result: {run.error_code.replaceAll("_", " ")}
        </p>
      )}
      <div className={`rounded-[8px] p-[14px] text-[13px] leading-[1.35] text-ownlayer-text ${summaryTone}`}>
        <strong className={`mb-1.5 block ${titleTone}`}>
          {run.status === "succeeded"
            ? "Apply completed"
            : run.status === "failed"
              ? "Apply failed"
              : run.status === "stale"
                ? "Plan expired"
                : "Infrastructure only"}
        </strong>
        {run.status === "succeeded"
          ? "The customer-owned infrastructure operation completed. Application delivery remains separate."
          : run.status === "failed"
            ? "Review the reported result before requesting another plan."
            : run.status === "stale"
              ? "Request a fresh plan before approving infrastructure changes."
              : "Wait for a terminal apply state. This operation does not configure or deploy your application."}
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          className={buttonClassName("secondary", "h-11 w-[150px]")}
          type="button"
          onClick={onRefresh}
          disabled={loading}
        >
          Refresh status
        </button>
        <button className={buttonClassName("secondary", "h-11 w-[186px]")} type="button" onClick={onBack}>
          Back to infrastructure
        </button>
      </div>
    </article>
  );
}
