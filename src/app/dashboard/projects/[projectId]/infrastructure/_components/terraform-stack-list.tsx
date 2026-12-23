"use client";

import { buttonClassName } from "@/components/ui/button";
import type { TerraformRun, TerraformStack } from "@/lib/api/terraform";
import { formatTerraformDate, isActiveTerraformRun, terraformRunLabel } from "./terraform-presentation";

type Props = {
  stacks: TerraformStack[];
  runsByStack: Record<string, TerraformRun[]>;
  selectedStackId: string;
  canManage: boolean;
  busy: boolean;
  hasConnection: boolean;
  addingStack: boolean;
  costAcknowledgements: Record<string, boolean>;
  onCostAcknowledgementChange: (runId: string, checked: boolean) => void;
  onAddStack: () => void;
  onCreatePlan: (stack: TerraformStack) => void;
  onDisconnectStack: (stack: TerraformStack) => void;
  onApprovePlan: (stack: TerraformStack, run: TerraformRun) => void;
};

export function TerraformStackList({
  stacks,
  runsByStack,
  selectedStackId,
  canManage,
  busy,
  hasConnection,
  addingStack,
  costAcknowledgements,
  onCostAcknowledgementChange,
  onAddStack,
  onCreatePlan,
  onDisconnectStack,
  onApprovePlan,
}: Props) {
  const otherStacks = stacks.filter((stack) => stack.stack_id !== selectedStackId);

  if (stacks.length <= 1) return null;

  return (
    <div className="grid min-w-0 gap-3 border-t border-ownlayer-border pt-[15px]">
      <div className="flex items-center justify-between gap-3 max-[560px]:items-start max-[560px]:flex-col">
        <h3>Registered infrastructure stacks</h3>
        {hasConnection && !addingStack && (
          <button className={buttonClassName("secondary")} type="button" onClick={onAddStack}>
            Register another stack
          </button>
        )}
      </div>
      {otherStacks.length === 0 ? (
        <p className="identity-muted">No other Terraform stacks are registered for this organization.</p>
      ) : (
        otherStacks.map((stack) => {
          const runs = runsByStack[stack.stack_id] ?? [];
          return (
            <article
              className="grid min-w-0 gap-3 rounded-lg border border-ownlayer-border bg-ownlayer-surface-subtle p-3.5"
              key={stack.stack_id}
            >
              <div className="flex items-start justify-between gap-3.5 max-[560px]:flex-col">
                <div>
                  <h4>{stack.name}</h4>
                  <p>
                    {stack.blueprint} · version {stack.blueprint_version}
                  </p>
                  <p>
                    State: <span className="font-mono text-ownlayer-info">{stack.status}</span> · Updated{" "}
                    {formatTerraformDate(stack.updated_at)}
                  </p>
                </div>
                {canManage && stack.status !== "disconnected" && (
                  <div className="flex flex-wrap justify-end gap-2 max-[560px]:justify-start">
                    <button
                      className={buttonClassName("secondary")}
                      type="button"
                      onClick={() => onCreatePlan(stack)}
                      disabled={busy || stack.status === "applying" || runs.some(isActiveTerraformRun)}
                    >
                      Request plan
                    </button>
                    <button
                      className={buttonClassName("secondary")}
                      type="button"
                      onClick={() => onDisconnectStack(stack)}
                      disabled={busy || stack.status === "applying" || runs.some(isActiveTerraformRun)}
                    >
                      Disconnect management
                    </button>
                  </div>
                )}
              </div>
              {runs.length === 0 ? (
                <p className="identity-muted">No Terraform plan runs have been recorded.</p>
              ) : (
                <div className="grid min-w-0 gap-[9px]">
                  {runs.map((run) => (
                    <section
                      className="grid min-w-0 gap-2 rounded-md border border-ownlayer-border bg-ownlayer-surface p-3"
                      key={run.run_id}
                      aria-label={`Terraform run ${run.run_id}`}
                    >
                      <div className="flex items-start justify-between gap-3.5">
                        <strong>{terraformRunLabel(run.status)}</strong>
                        <time dateTime={run.updated_at}>{formatTerraformDate(run.updated_at)}</time>
                      </div>
                      {run.error_code && <p role="status">Result: {run.error_code.replaceAll("_", " ")}</p>}
                      {run.plan_summary && (
                        <ul className="m-0 grid min-w-0 gap-1.5 wrap-anywhere pl-[18px] font-mono text-[10px] text-ownlayer-muted">
                          {run.plan_summary.map((line, index) => (
                            <li key={`${run.run_id}-${index}`}>{line}</li>
                          ))}
                        </ul>
                      )}
                      {run.plan_digest && (
                        <p className="m-0 wrap-anywhere">
                          Plan digest <code>{run.plan_digest}</code>
                        </p>
                      )}
                      {canManage && run.status === "planned" && run.plan_digest && (
                        <div className="grid min-w-0 gap-2.5 border-t border-ownlayer-border pt-2.5">
                          <label>
                            <input
                              type="checkbox"
                              checked={Boolean(costAcknowledgements[run.run_id])}
                              onChange={(event) =>
                                onCostAcknowledgementChange(run.run_id, event.target.checked)
                              }
                            />
                            I acknowledge that AWS charges will apply. No price estimate is available.
                          </label>
                          <button
                            className={buttonClassName("primary")}
                            type="button"
                            disabled={busy || !costAcknowledgements[run.run_id]}
                            onClick={() => onApprovePlan(stack, run)}
                          >
                            Approve reviewed plan and apply
                          </button>
                        </div>
                      )}
                    </section>
                  ))}
                </div>
              )}
            </article>
          );
        })
      )}
    </div>
  );
}
