"use client";

import { buttonClassName } from "@/components/ui/button";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError, isStaleRequest } from "@/lib/api/client";
import type { EventFollower } from "../../delivery/_components/use-event-followers";
import { useEventFollowers } from "../../delivery/_components/use-event-followers";
import {
  approveTerraformPlan,
  disconnectTerraformStack,
  listTerraformRuns,
  listTerraformStacks,
  requestTerraformPlan,
  getTerraformRun,
  streamTerraformRun,
  terraformRunEventsUrl,
} from "@/lib/api/terraform";
import type { TerraformRun, TerraformStack, VerifiedAwsConnection } from "@/lib/api/terraform";
import { useWorkspace } from "@/providers/workspace-provider";
import { useConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { formatTerraformDate, isActiveTerraformRun, terraformRunLabel } from "./terraform-presentation";
import { TerraformStackList } from "./terraform-stack-list";
import { TerraformConnectionForm } from "./terraform-connection-form";
import { TerraformStackForm } from "./terraform-stack-form";
import { TerraformRunPanel } from "./terraform-run-panel";
import { TerraformWorkflowSummary } from "./terraform-workflow-summary";

type FeatureState = "loading" | "enabled" | "disabled" | "error";
export function TerraformManager({
  isFocused,
  onFocusChange,
}: {
  isFocused: boolean;
  onFocusChange: (focused: boolean) => void;
}) {
  const { confirm, confirmationDialog } = useConfirmationDialog();
  const { project, organizations } = useWorkspace();
  const organizationId = project?.organization_id ?? "";
  const organization = organizations.find((item) => item.organization_id === organizationId);
  const canManage = ["owner", "admin"].includes(organization?.role ?? "");
  const [featureState, setFeatureState] = useState<FeatureState>("loading");
  const [stacks, setStacks] = useState<TerraformStack[]>([]);
  const [runsByStack, setRunsByStack] = useState<Record<string, TerraformRun[]>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [connection, setConnection] = useState<VerifiedAwsConnection | null>(null);
  const [region, setRegion] = useState("eu-central-1");
  const [showConnectStep, setShowConnectStep] = useState(false);
  const [costAcknowledgements, setCostAcknowledgements] = useState<Record<string, boolean>>({});
  const [addingStack, setAddingStack] = useState(false);
  const [activeStackId, setActiveStackId] = useState("");

  const refresh = useCallback(
    async (signal?: AbortSignal, showLoading = true) => {
      if (!organizationId) return;
      if (showLoading) setLoading(true);
      setError("");
      try {
        const { items } = await listTerraformStacks(organizationId, signal);
        if (signal?.aborted) return;
        setFeatureState("enabled");
        setStacks(items);
        setActiveStackId((current) =>
          items.some((item) => item.stack_id === current) ? current : (items[0]?.stack_id ?? ""),
        );
        const entries = await Promise.all(
          items.map(async (stack) => {
            try {
              const result = await listTerraformRuns(organizationId, stack.stack_id, signal);
              return [stack.stack_id, result.items] as const;
            } catch (cause) {
              if (!signal?.aborted && !isStaleRequest(cause)) {
                throw cause;
              }
              return [stack.stack_id, []] as const;
            }
          }),
        );
        if (!signal?.aborted) setRunsByStack(Object.fromEntries(entries));
      } catch (cause) {
        if (signal?.aborted || isStaleRequest(cause)) return;
        if (cause instanceof ApiError && cause.status === 404) {
          setFeatureState("disabled");
          setStacks([]);
          setRunsByStack({});
          setError("");
        } else {
          setFeatureState("error");
          setError(messageOf(cause, "Could not load AWS infrastructure"));
        }
      } finally {
        if (!signal?.aborted && showLoading) setLoading(false);
      }
    },
    [organizationId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void refresh(controller.signal);
    });
    return () => controller.abort();
  }, [refresh]);

  const hasActiveRun = useMemo(
    () => Object.values(runsByStack).some((runs) => runs.some(isActiveTerraformRun)),
    [runsByStack],
  );
  const runFollowers = useMemo<EventFollower<TerraformRun>[]>(
    () =>
      Object.entries(runsByStack).flatMap(([stackId, runs]) =>
        runs.filter(isActiveTerraformRun).map((run) => {
          const eventsUrl = run.events_url ?? terraformRunEventsUrl(organizationId, stackId, run.run_id);
          return {
            key: `${organizationId}:${stackId}:${run.run_id}`,
            connect: (signal, onEvent, lastEventId) =>
              streamTerraformRun(eventsUrl, signal, onEvent, lastEventId),
            reconcile: (signal) => getTerraformRun(organizationId, stackId, run.run_id, signal),
            parseSnapshot: (event) => {
              if (event.type !== "terraform_run.snapshot" && event.type !== "terraform_run.terminal")
                return null;
              try {
                const value = JSON.parse(event.data) as TerraformRun;
                return value.run_id === run.run_id ? value : null;
              } catch {
                return null;
              }
            },
            applySnapshot: (value) =>
              setRunsByStack((current) => ({
                ...current,
                [stackId]: current[stackId]?.map((item) => (item.run_id === run.run_id ? value : item)) ?? [
                  value,
                ],
              })),
            isTerminal: (value) => !isActiveTerraformRun(value),
          };
        }),
      ),
    [organizationId, runsByStack],
  );
  useEventFollowers(runFollowers, featureState === "enabled" && hasActiveRun);

  async function createPlan(stack: TerraformStack) {
    if (!canManage || !organizationId || stack.status === "applying" || stack.status === "disconnected")
      return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await requestTerraformPlan(organizationId, stack.stack_id);
      setActiveStackId(stack.stack_id);
      setNotice(`Plan requested for ${stack.name}. Its status will appear here when ready.`);
      await refresh(undefined, false);
    } catch (cause) {
      setError(messageOf(cause, "Could not request a Terraform plan"));
    } finally {
      setBusy(false);
    }
  }

  async function approvePlan(stack: TerraformStack, run: TerraformRun) {
    if (!canManage || !organizationId || !run.plan_digest || !costAcknowledgements[run.run_id]) return;
    const approved = await confirm({
      title: `Apply the reviewed plan for ${stack.name}?`,
      description: "AWS charges will apply. No price estimate is available.",
      confirmLabel: "Approve and apply",
    });
    if (!approved) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await approveTerraformPlan(organizationId, stack.stack_id, run.run_id, run.plan_digest);
      setNotice(`Approval sent for ${stack.name}. Checking the apply status.`);
      await refresh(undefined, false);
    } catch (cause) {
      setError(messageOf(cause, "Could not approve this Terraform plan"));
    } finally {
      setBusy(false);
    }
  }

  async function disconnectStack(stack: TerraformStack) {
    if (!canManage || !organizationId) return;
    const confirmed = await confirm({
      title: `Disconnect ${stack.name} from Ownlayer management?`,
      description: "Existing AWS resources will not be destroyed.",
      confirmLabel: "Disconnect stack",
      tone: "danger",
    });
    if (!confirmed) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await disconnectTerraformStack(organizationId, stack.stack_id);
      setNotice(`${stack.name} disconnected from management. Its AWS resources remain in your account.`);
      await refresh(undefined, false);
    } catch (cause) {
      setError(messageOf(cause, "Could not disconnect the Terraform stack"));
    } finally {
      setBusy(false);
    }
  }

  if (loading)
    return (
      <p className="identity-muted" role="status">
        Checking optional AWS infrastructure…
      </p>
    );
  if (featureState === "disabled") {
    return (
      <section
        className="grid min-w-0 content-start gap-[14px] rounded-lg border border-ownlayer-border bg-ownlayer-surface p-6 max-[560px]:p-4 [&>p]:m-0 [&>p]:text-[13px] [&>p]:leading-[18px] [&>p]:text-ownlayer-muted"
        aria-labelledby="terraform-heading"
      >
        <header className="flex items-center justify-between gap-3">
          <h2 className="m-0 text-[18px] font-semibold leading-6" id="terraform-heading">
            AWS Terraform
          </h2>
          <span className="inline-flex h-[30px] w-[100px] items-center justify-center rounded-md bg-ownlayer-surface-raised px-3 text-xs text-ownlayer-muted">
            Optional
          </span>
        </header>
        <p>
          This feature is not enabled for this Ownlayer deployment. VPS management remains available above.
        </p>
      </section>
    );
  }

  if (!isFocused) {
    return (
      <section
        className="grid min-w-0 content-start gap-[14px] rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[560px]:p-4 [&>p]:m-0 [&>p]:text-[13px] [&>p]:leading-[1.35] [&>p]:text-ownlayer-muted"
        aria-labelledby="terraform-heading"
      >
        <header>
          <h2 className="m-0 text-[18px] font-semibold leading-6" id="terraform-heading">
            AWS Terraform
          </h2>
        </header>
        <p>Provision customer AWS infrastructure from a reviewed, versioned blueprint.</p>
        <span className="inline-flex h-[30px] w-[100px] items-center justify-center rounded-md bg-ownlayer-surface-raised px-3 text-xs text-ownlayer-muted">
          Optional
        </span>
        {featureState === "error" ? (
          <div className="grid min-w-0 justify-items-start gap-2">
            <p className="m-0 text-xs text-ownlayer-danger" role="alert">
              {error || "AWS infrastructure is unavailable."}
            </p>
            <button className={buttonClassName("secondary")} type="button" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : (
          <button
            className={buttonClassName("secondary", "h-11 w-[196px] justify-self-start")}
            type="button"
            onClick={() => onFocusChange(true)}
          >
            Open AWS Terraform
          </button>
        )}
        <div className="grid min-w-0 w-[min(304px,calc(100%+2px))] gap-1.5 rounded-lg bg-ownlayer-info-subtle p-[14px] text-[13px] leading-[18px] text-ownlayer-text">
          <strong className="text-ownlayer-info">Feature availability</strong>
          <p className="m-0 text-ownlayer-muted">
            Show these controls only if AWS/Terraform is enabled for this deployment.
          </p>
        </div>
      </section>
    );
  }

  const selectedStack = stacks.find((stack) => stack.stack_id === activeStackId) ?? stacks[0];
  const selectedRuns = selectedStack ? (runsByStack[selectedStack.stack_id] ?? []) : [];
  const latestRun = selectedRuns.reduce<TerraformRun | undefined>((latest, run) => {
    if (!latest) return run;
    return new Date(run.updated_at).getTime() > new Date(latest.updated_at).getTime() ? run : latest;
  }, undefined);
  const applyingStatuses: TerraformRun["status"][] = ["approved", "applying", "succeeded", "failed", "stale"];
  const step = showConnectStep
    ? 1
    : addingStack
      ? 2
      : !connection && !selectedStack
        ? 1
        : !selectedStack
          ? 2
          : latestRun && applyingStatuses.includes(latestRun.status)
            ? 4
            : 3;
  const planReviewOpen = latestRun?.status === "planned";

  return (
    <section className="grid min-w-0 gap-[18px]" aria-labelledby="terraform-heading">
      {confirmationDialog}
      <header className="flex min-h-[71px] items-start justify-between gap-[14px] max-[560px]:flex-col">
        <div className="max-w-[700px]">
          <h1
            className="mb-1 text-[30px] font-semibold leading-[36px] tracking-[-.04em]"
            id="terraform-heading"
          >
            {step === 1
              ? "Connect AWS role"
              : step === 2
                ? "Prepare infrastructure stack"
                : planReviewOpen && latestRun?.plan_digest
                  ? "Review Terraform plan"
                  : latestRun
                    ? "Terraform apply status"
                    : "Registered infrastructure stack"}
          </h1>
          <p className="mb-0 text-[14px] leading-[1.35] text-ownlayer-muted">
            AWS Terraform · Available only when enabled for this Ownlayer deployment.
          </p>
        </div>
        {step > 2 && (
          <div className="flex flex-wrap justify-end gap-2 max-[560px]:justify-start">
            <button
              className={buttonClassName("secondary")}
              type="button"
              onClick={() => void refresh()}
              disabled={loading}
            >
              Refresh
            </button>
            <button
              className={buttonClassName("secondary")}
              type="button"
              onClick={() => onFocusChange(false)}
            >
              Back to infrastructure
            </button>
          </div>
        )}
      </header>
      <ol
        className="m-0 grid min-w-0 h-[62px] list-none grid-cols-4 gap-3 p-0 max-[900px]:h-auto max-[900px]:grid-cols-2 max-[560px]:grid-cols-1"
        aria-label="AWS Terraform setup progress"
      >
        {["Verify account", "Register stack", "Review plan", "Apply"].map((label, index) => (
          <li
            key={label}
            aria-current={step === index + 1 ? "step" : undefined}
            className={`flex h-[62px] min-w-0 items-center gap-[10px] rounded-[9px] border border-ownlayer-border px-3 ${step === index + 1 ? "bg-ownlayer-selection" : "bg-ownlayer-surface"}`}
          >
            <span
              className={`grid min-w-0 size-8 shrink-0 place-items-center rounded-full text-[14px] font-semibold ${step > index + 1 ? "bg-ownlayer-success-subtle text-ownlayer-success" : step === index + 1 ? "bg-ownlayer-success-subtle text-ownlayer-success" : "bg-ownlayer-surface-hover text-ownlayer-muted"}`}
            >
              {step > index + 1 ? "✓" : index + 1}
            </span>
            <span className="grid min-w-0 gap-0.5">
              <span className="text-[13px] font-semibold leading-[1.35]">{label}</span>
              <span className="text-[12px] leading-[1.35] text-ownlayer-muted">
                {step === index + 1 ? "Current" : step > index + 1 ? "Complete" : "Upcoming"}
              </span>
            </span>
          </li>
        ))}
      </ol>
      {(error || notice) && (
        <p
          className={`identity-message ${error ? "identity-error" : "identity-success"}`}
          role={error ? "alert" : "status"}
        >
          {error || notice}
        </p>
      )}
      {featureState === "error" && !error && <p role="alert">AWS infrastructure is unavailable.</p>}
      {canManage ? (
        <div className="mt-[6px] grid min-w-0 grid-cols-[minmax(0,720fr)_minmax(0,352fr)] items-start gap-6 max-[900px]:grid-cols-1">
          {(!stacks.length || addingStack) && (!connection || showConnectStep) && (
            <TerraformConnectionForm
              organizationId={organizationId}
              connection={connection}
              region={region}
              onRegionChange={setRegion}
              step={step}
              busy={busy}
              onBusyChange={setBusy}
              onConnected={(verified) => {
                setConnection(verified);
                setRegion(verified.region);
                setShowConnectStep(false);
              }}
              onError={setError}
              onNotice={setNotice}
              onCancel={() => {
                setShowConnectStep(false);
                onFocusChange(false);
              }}
            />
          )}
          {connection && (!stacks.length || addingStack) && !showConnectStep && (
            <TerraformStackForm
              organizationId={organizationId}
              connection={connection}
              step={step}
              busy={busy}
              onBusyChange={setBusy}
              onCreated={(created) => {
                setActiveStackId(created.stack_id);
                setAddingStack(false);
                void refresh(undefined, false);
              }}
              onError={setError}
              onNotice={setNotice}
              onBack={() => {
                if (selectedStack) setAddingStack(false);
                else setShowConnectStep(true);
              }}
            />
          )}
          {selectedStack && !addingStack && !latestRun && (
            <article className="grid min-w-0 content-start gap-[14px] rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4">
              <div>
                <h2 className="mb-1 text-[18px] font-semibold leading-[1.35]">Registered stack</h2>
                <p className="mb-0 text-[13px] leading-[1.35] text-ownlayer-muted">
                  Registration stores the versioned blueprint. It does not create cloud resources yet.
                </p>
              </div>
              <div className="flex min-h-8 items-center justify-between gap-3">
                <h3 className="mb-0 text-[17px] font-semibold leading-[1.35]">{selectedStack.name}</h3>
                <span className="inline-flex h-8 min-w-[144px] items-center rounded-[6px] bg-ownlayer-surface-hover px-2 text-[12px] font-medium text-ownlayer-muted">
                  • Registered
                </span>
              </div>
              <dl className="m-0 grid min-w-0 gap-2 [&>div]:grid [&>div]:grid-cols-[180px_minmax(0,1fr)] [&>div]:gap-3 [&_dt]:text-[13px] [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:text-[14px] [&_dd]:font-medium">
                <div>
                  <dt>Stack</dt>
                  <dd>{selectedStack.name}</dd>
                </div>
                <div>
                  <dt>Region</dt>
                  <dd>{connection?.region ?? "Not reported"}</dd>
                </div>
                <div>
                  <dt>Blueprint</dt>
                  <dd>VPC + VPS + PostgreSQL</dd>
                </div>
                <div>
                  <dt>Terraform plan</dt>
                  <dd>Not created</dd>
                </div>
              </dl>
              <div className="rounded-[8px] bg-ownlayer-info-subtle p-[14px] text-[13px] leading-[1.35] text-ownlayer-text">
                <strong className="mb-1.5 block text-ownlayer-info">Create and review a plan</strong>A
                separate plan must be reviewed before approving infrastructure changes.
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  className={buttonClassName("primary", "h-11 w-[176px]")}
                  type="button"
                  onClick={() => void createPlan(selectedStack)}
                  disabled={busy || selectedStack.status === "applying"}
                >
                  {busy ? "Creating…" : "Create plan"}
                </button>
                <button
                  className={buttonClassName("secondary", "h-11 w-[104px]")}
                  type="button"
                  onClick={() => setAddingStack(true)}
                >
                  Back
                </button>
              </div>
            </article>
          )}
          {selectedStack && !addingStack && planReviewOpen && latestRun?.plan_digest && (
            <TerraformRunPanel
              mode="review"
              stack={selectedStack}
              run={latestRun}
              costAcknowledged={Boolean(costAcknowledgements[latestRun.run_id])}
              busy={busy}
              loading={loading}
              onCostAcknowledged={(acknowledged) =>
                setCostAcknowledgements((current) => ({ ...current, [latestRun.run_id]: acknowledged }))
              }
              onApprove={() => void approvePlan(selectedStack, latestRun)}
              onRefresh={() => void refresh()}
              onBack={() => onFocusChange(false)}
            />
          )}
          {selectedStack && !addingStack && step === 4 && latestRun && (
            <TerraformRunPanel
              mode="apply"
              stack={selectedStack}
              run={latestRun}
              costAcknowledged={Boolean(costAcknowledgements[latestRun.run_id])}
              busy={busy}
              loading={loading}
              onCostAcknowledged={(acknowledged) =>
                setCostAcknowledgements((current) => ({ ...current, [latestRun.run_id]: acknowledged }))
              }
              onApprove={() => void approvePlan(selectedStack, latestRun)}
              onRefresh={() => void refresh()}
              onBack={() => onFocusChange(false)}
            />
          )}
          {selectedStack &&
            !addingStack &&
            step !== 4 &&
            latestRun &&
            (!planReviewOpen || !latestRun.plan_digest) && (
              <article className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none grid gap-3.5 p-[18px]">
                <div className="flex items-start justify-between gap-3.5 max-[560px]:flex-col">
                  <div>
                    <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
                      {latestRun?.status === "planned"
                        ? "PLAN READY FOR REVIEW"
                        : latestRun
                          ? "APPLY STATUS"
                          : "REGISTERED STACK"}
                    </div>
                    <h2>{selectedStack.name}</h2>
                    <p>
                      {selectedStack.blueprint} · version {selectedStack.blueprint_version}
                    </p>
                    <p>
                      Stack status:{" "}
                      <span className="font-mono text-ownlayer-info">
                        {selectedStack.status.replaceAll("_", " ")}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2 max-[560px]:justify-start">
                    {!latestRun && (
                      <button
                        className={buttonClassName("primary")}
                        type="button"
                        onClick={() => void createPlan(selectedStack)}
                        disabled={busy || selectedStack.status === "applying"}
                      >
                        Create plan
                      </button>
                    )}
                    {selectedStack.status !== "disconnected" && (
                      <button
                        className={buttonClassName("secondary")}
                        type="button"
                        onClick={() => void disconnectStack(selectedStack)}
                        disabled={
                          busy ||
                          selectedStack.status === "applying" ||
                          selectedRuns.some(isActiveTerraformRun)
                        }
                      >
                        Disconnect management
                      </button>
                    )}
                  </div>
                </div>
                {latestRun ? (
                  <section
                    className="grid min-w-0 gap-2 rounded-md border border-ownlayer-border bg-ownlayer-surface p-3"
                    aria-label={`Terraform run ${latestRun.run_id}`}
                  >
                    <div className="flex items-start justify-between gap-3.5">
                      <strong>{terraformRunLabel(latestRun.status)}</strong>
                      <time dateTime={latestRun.updated_at}>{formatTerraformDate(latestRun.updated_at)}</time>
                    </div>
                    {latestRun.error_code && (
                      <p role="status">Result: {latestRun.error_code.replaceAll("_", " ")}</p>
                    )}
                    {latestRun.plan_summary && (
                      <ul className="m-0 grid min-w-0 gap-1.5 wrap-anywhere pl-[18px] font-mono text-[10px] text-ownlayer-muted">
                        {latestRun.plan_summary.map((line, index) => (
                          <li key={`${latestRun.run_id}-${index}`}>{line}</li>
                        ))}
                      </ul>
                    )}
                    {latestRun.plan_digest && (
                      <p className="m-0 wrap-anywhere">
                        Plan digest <code>{latestRun.plan_digest}</code>
                      </p>
                    )}
                    {latestRun.status === "planned" && latestRun.plan_digest && (
                      <div className="grid min-w-0 gap-2.5 border-t border-ownlayer-border pt-2.5">
                        <label>
                          <input
                            type="checkbox"
                            checked={Boolean(costAcknowledgements[latestRun.run_id])}
                            onChange={(event) =>
                              setCostAcknowledgements((current) => ({
                                ...current,
                                [latestRun.run_id]: event.target.checked,
                              }))
                            }
                          />
                          I acknowledge that AWS charges will apply. No price estimate is available.
                        </label>
                        <button
                          className={buttonClassName("primary")}
                          type="button"
                          disabled={busy || !costAcknowledgements[latestRun.run_id]}
                          onClick={() => void approvePlan(selectedStack, latestRun)}
                        >
                          Approve reviewed plan and apply
                        </button>
                      </div>
                    )}
                  </section>
                ) : (
                  <p className="identity-muted">No plan has been requested for this stack.</p>
                )}
              </article>
            )}
          <aside className="grid min-w-0 content-start" aria-label="Terraform workflow details">
            <TerraformWorkflowSummary
              step={step}
              region={region}
              isConnected={Boolean(connection)}
              selectedStack={selectedStack}
              latestRun={latestRun}
              planReviewOpen={planReviewOpen}
            />
          </aside>
        </div>
      ) : (
        <p className="identity-muted">
          Organization administrators can manage AWS connections and Terraform stacks.
        </p>
      )}

      <TerraformStackList
        stacks={stacks}
        runsByStack={runsByStack}
        selectedStackId={selectedStack?.stack_id ?? ""}
        canManage={canManage}
        busy={busy}
        hasConnection={Boolean(connection)}
        addingStack={addingStack}
        costAcknowledgements={costAcknowledgements}
        onCostAcknowledgementChange={(runId, checked) =>
          setCostAcknowledgements((current) => ({ ...current, [runId]: checked }))
        }
        onAddStack={() => setAddingStack(true)}
        onCreatePlan={(stack) => void createPlan(stack)}
        onDisconnectStack={(stack) => void disconnectStack(stack)}
        onApprovePlan={(stack, run) => void approvePlan(stack, run)}
      />
    </section>
  );
}

function messageOf(cause: unknown, fallback: string) {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}
