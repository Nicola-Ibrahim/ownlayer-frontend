"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ApiError, isStaleRequest } from "@/lib/api/client";
import {
  approveTerraformPlan,
  connectAwsAccount,
  createTerraformStack,
  disconnectTerraformStack,
  listTerraformRuns,
  listTerraformStacks,
  requestTerraformPlan,
} from "@/lib/api/terraform";
import type { TerraformRun, TerraformStack, VerifiedAwsConnection } from "@/lib/api/terraform";
import { useWorkspace } from "@/providers/workspace-provider";
import styles from "./terraform-manager.module.css";

type FeatureState = "loading" | "enabled" | "disabled" | "error";
const activeRun = (run: TerraformRun) =>
  run.status === "pending" ||
  run.status === "running" ||
  run.status === "approved" ||
  run.status === "applying";
const terraformFormClassName =
  "grid min-w-0 gap-3 rounded-lg border border-ownlayer-border bg-ownlayer-surface-subtle p-[15px] [&_h3]:mt-1 [&_h3]:text-[13px] [&_p]:text-[11px] [&_p]:leading-[1.55] [&_p]:text-ownlayer-muted [&_label]:grid [&_label]:min-w-0 [&_label]:gap-[5px] [&_label]:text-xs [&_label_small]:text-[10px] [&_label_small]:text-ownlayer-muted [&_input]:min-h-[38px] [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-ownlayer-border [&_input]:bg-ownlayer-surface [&_input]:px-3 [&_input]:py-2 [&_input]:text-ownlayer-text [&_select]:min-h-[38px] [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-ownlayer-border [&_select]:bg-ownlayer-surface [&_select]:px-3 [&_select]:py-2 [&_select]:text-ownlayer-text [&_textarea]:min-h-[78px] [&_textarea]:w-full [&_textarea]:min-w-0 [&_textarea]:resize-y [&_textarea]:rounded-md [&_textarea]:border [&_textarea]:border-ownlayer-border [&_textarea]:bg-ownlayer-surface [&_textarea]:px-3 [&_textarea]:py-2 [&_textarea]:font-mono [&_textarea]:text-[11px] [&_textarea]:text-ownlayer-text [&_button]:justify-self-start";

const runLabel = (status: TerraformRun["status"]) =>
  status === "pending"
    ? "Queued"
    : status === "running"
      ? "Preparing plan"
      : status === "planned"
        ? "Awaiting approval"
        : status === "approved"
          ? "Approved"
          : status === "applying"
            ? "Applying"
            : status === "succeeded"
              ? "Completed"
              : status === "stale"
                ? "Plan expired"
                : "Failed";

export function TerraformManager({
  isFocused,
  onFocusChange,
}: {
  isFocused: boolean;
  onFocusChange: (focused: boolean) => void;
}) {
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
  const [showConnectStep, setShowConnectStep] = useState(false);
  const [roleArn, setRoleArn] = useState("");
  const [externalId, setExternalId] = useState("");
  const [region, setRegion] = useState("eu-central-1");
  const [stateBucket, setStateBucket] = useState("");
  const [statePrefix, setStatePrefix] = useState("ownlayer/atlas");
  const [stackName, setStackName] = useState("");
  const [sshPublicKey, setSshPublicKey] = useState("");
  const [managementCidr, setManagementCidr] = useState("");
  const [networkCidr, setNetworkCidr] = useState("10.20.0.0/16");
  const [instanceType, setInstanceType] = useState("t3.small");
  const [databaseStorage, setDatabaseStorage] = useState("20");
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
    () => Object.values(runsByStack).some((runs) => runs.some(activeRun)),
    [runsByStack],
  );
  useEffect(() => {
    if (!hasActiveRun) return;
    const timer = window.setInterval(() => void refresh(undefined, false), 3000);
    return () => window.clearInterval(timer);
  }, [hasActiveRun, refresh]);

  async function submitConnection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || !organizationId) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const verified = await connectAwsAccount(organizationId, {
        role_arn: roleArn.trim(),
        external_id: externalId,
        region: region.trim(),
        state_bucket: stateBucket.trim(),
        state_key_prefix: statePrefix.trim(),
      });
      setConnection(verified);
      setRoleArn(verified.role_arn);
      setExternalId("");
      setRegion(verified.region);
      setStateBucket(verified.state_bucket);
      setStatePrefix(verified.state_key_prefix);
      setShowConnectStep(false);
      setNotice(`AWS account ${verified.account_id} verified. Create a stack using this connection.`);
    } catch (cause) {
      setError(messageOf(cause, "Could not verify the AWS account"));
    } finally {
      setExternalId("");
      setBusy(false);
    }
  }

  async function submitStack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || !organizationId || !connection) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const created = await createTerraformStack(organizationId, {
        connection_id: connection.connection_id,
        name: stackName.trim(),
        ssh_public_key: sshPublicKey.trim(),
        management_cidr: managementCidr.trim(),
        network_cidr: networkCidr.trim(),
        instance_type: instanceType,
        database_storage_gib: Number(databaseStorage),
      });
      setStackName("");
      setSshPublicKey("");
      setManagementCidr("");
      setActiveStackId(created.stack_id);
      setAddingStack(false);
      setNotice(`${created.name} registered. Request a plan to review proposed infrastructure changes.`);
      await refresh(undefined, false);
    } catch (cause) {
      setError(messageOf(cause, "Could not register the Terraform stack"));
    } finally {
      setBusy(false);
    }
  }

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
    const approved = window.confirm(
      `Approve the reviewed plan for ${stack.name} and start applying it? AWS charges will apply; no price estimate is available.`,
    );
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
    const confirmed = window.confirm(
      `Disconnect ${stack.name} from Ownlayer management? Existing AWS resources will not be destroyed.`,
    );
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
        className="grid content-start gap-[14px] rounded-lg border border-ownlayer-border bg-ownlayer-surface p-6 max-[560px]:p-4 [&>p]:m-0 [&>p]:text-[13px] [&>p]:leading-[18px] [&>p]:text-ownlayer-muted"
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
        className="grid content-start gap-[14px] rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[560px]:p-4 [&>p]:m-0 [&>p]:text-[13px] [&>p]:leading-[1.35] [&>p]:text-ownlayer-muted"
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
          <div className="grid justify-items-start gap-2">
            <p className="m-0 text-xs text-ownlayer-danger" role="alert">
              {error || "AWS infrastructure is unavailable."}
            </p>
            <button className="secondary-button" type="button" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : (
          <button
            className="secondary-button h-11 w-[196px] justify-self-start"
            type="button"
            onClick={() => onFocusChange(true)}
          >
            Open AWS Terraform
          </button>
        )}
        <div className="grid w-[min(304px,calc(100%+2px))] gap-1.5 rounded-lg bg-ownlayer-info-subtle p-[14px] text-[13px] leading-[18px] text-ownlayer-text">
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
    <section className="grid gap-[18px]" aria-labelledby="terraform-heading">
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
        {step > 4 && (
          <div className="flex flex-wrap justify-end gap-2 max-[560px]:justify-start">
            <button
              className="secondary-button"
              type="button"
              onClick={() => void refresh()}
              disabled={loading}
            >
              Refresh
            </button>
            <button className="secondary-button" type="button" onClick={() => onFocusChange(false)}>
              Back to infrastructure
            </button>
          </div>
        )}
      </header>
      <ol
        className="m-0 grid h-[62px] list-none grid-cols-4 gap-3 p-0 max-[900px]:h-auto max-[900px]:grid-cols-2 max-[560px]:grid-cols-1"
        aria-label="AWS Terraform setup progress"
      >
        {["Verify account", "Register stack", "Review plan", "Apply"].map((label, index) => (
          <li
            key={label}
            aria-current={step === index + 1 ? "step" : undefined}
            className={`flex h-[62px] min-w-0 items-center gap-[10px] rounded-[9px] border border-ownlayer-border px-3 ${step === index + 1 ? "bg-ownlayer-selection" : "bg-ownlayer-surface"}`}
          >
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-full text-[14px] font-semibold ${step > index + 1 ? "bg-ownlayer-success-subtle text-ownlayer-success" : step === index + 1 ? "bg-ownlayer-success-subtle text-ownlayer-success" : "bg-ownlayer-surface-hover text-ownlayer-muted"}`}
            >
              {step > index + 1 ? "✓" : index + 1}
            </span>
            <span className="grid gap-0.5">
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
        <div className="mt-[6px] grid grid-cols-[minmax(0,720fr)_minmax(0,352fr)] items-start gap-6 max-[900px]:grid-cols-1">
          {(!stacks.length || addingStack) && (!connection || showConnectStep) && (
            <form
              className={
                step === 1
                  ? "grid min-w-0 content-start grid-cols-2 gap-x-4 gap-y-3 rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4"
                  : terraformFormClassName
              }
              onSubmit={submitConnection}
            >
              <div>
                {step !== 1 && <div className="eyebrow">1 / VERIFY ACCOUNT</div>}
                <h3 className={step === 1 ? "mb-0 text-[18px] font-semibold leading-[1.35]" : ""}>
                  {step === 1 ? "Customer AWS account" : "Connect an AWS role"}
                </h3>
                <p className={step === 1 ? "mt-2 text-[13px] leading-[1.35] text-ownlayer-muted" : ""}>
                  {step === 1
                    ? "Verify the customer role and state bucket before saving the connection reference."
                    : "Ownlayer verifies the role and bucket before it saves the connection reference."}
                </p>
              </div>
              <label
                className={
                  step === 1 ? "col-span-full grid gap-[6px] text-[13px] font-medium leading-[1.35]" : ""
                }
              >
                IAM role ARN
                <input
                  className={
                    step === 1
                      ? "h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 text-[14px] font-normal text-ownlayer-text placeholder:text-ownlayer-text"
                      : ""
                  }
                  value={roleArn}
                  onChange={(event) => setRoleArn(event.target.value)}
                  required
                  maxLength={640}
                  placeholder={step === 1 ? "arn:aws:iam::123456789012:role/ownlayer" : undefined}
                />
              </label>
              {step === 1 ? (
                <div className="col-span-full grid grid-cols-2 gap-4 max-[600px]:grid-cols-1">
                  <label className="grid min-w-0 gap-[6px] text-[13px] font-medium leading-[1.35]">
                    External ID
                    <input
                      className="h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 text-[14px] font-normal text-ownlayer-text placeholder:text-ownlayer-text"
                      type="password"
                      autoComplete="off"
                      value={externalId}
                      onChange={(event) => setExternalId(event.target.value)}
                      minLength={16}
                      maxLength={128}
                      required
                      placeholder="••••••••••••••"
                    />
                    <small className="text-[12px] font-normal leading-[1.35] text-ownlayer-muted">
                      Cleared after verification
                    </small>
                  </label>
                  <label className="grid min-w-0 gap-[6px] text-[13px] font-medium leading-[1.35]">
                    AWS region
                    <input
                      className="h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 text-[14px] font-normal text-ownlayer-text"
                      value={region}
                      onChange={(event) => setRegion(event.target.value)}
                      required
                      maxLength={40}
                    />
                  </label>
                </div>
              ) : (
                <>
                  <label>
                    External ID
                    <input
                      type="password"
                      autoComplete="off"
                      value={externalId}
                      onChange={(event) => setExternalId(event.target.value)}
                      minLength={16}
                      maxLength={128}
                      required
                    />
                    <small>Submitted for verification and cleared from this form afterward.</small>
                  </label>
                  <label>
                    AWS region
                    <input
                      value={region}
                      onChange={(event) => setRegion(event.target.value)}
                      required
                      maxLength={40}
                    />
                  </label>
                </>
              )}
              <label
                className={
                  step === 1 ? "col-span-full grid gap-[6px] text-[13px] font-medium leading-[1.35]" : ""
                }
              >
                Customer S3 state bucket
                <input
                  className={
                    step === 1
                      ? "h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 text-[14px] font-normal text-ownlayer-text placeholder:text-ownlayer-text"
                      : ""
                  }
                  value={stateBucket}
                  onChange={(event) => setStateBucket(event.target.value)}
                  required
                  maxLength={63}
                  placeholder={step === 1 ? "studio-north-terraform-state" : undefined}
                />
                {step === 1 && (
                  <small className="text-[12px] font-normal leading-[1.35] text-ownlayer-muted">
                    State remains in your AWS account.
                  </small>
                )}
              </label>
              <label
                className={
                  step === 1 ? "col-span-full grid gap-[6px] text-[13px] font-medium leading-[1.35]" : ""
                }
              >
                State key prefix
                <input
                  className={
                    step === 1
                      ? "h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 text-[14px] font-normal text-ownlayer-text"
                      : ""
                  }
                  value={statePrefix}
                  onChange={(event) => setStatePrefix(event.target.value)}
                  required
                  maxLength={500}
                />
              </label>
              <div
                className={
                  step === 1
                    ? "col-span-full flex flex-wrap gap-3 border-t border-ownlayer-border pt-4"
                    : "contents"
                }
              >
                <button
                  className={step === 1 ? "primary-button h-11 w-[224px]" : "primary-button"}
                  disabled={
                    busy || !roleArn || externalId.length < 16 || !region || !stateBucket || !statePrefix
                  }
                >
                  {busy ? "Verifying…" : "Verify AWS connection"}
                </button>
                {step === 1 && (
                  <button
                    className="secondary-button h-11 w-[100px]"
                    type="button"
                    onClick={() => {
                      setShowConnectStep(false);
                      onFocusChange(false);
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}
          {connection && (!stacks.length || addingStack) && !showConnectStep && (
            <form
              className={
                step === 2
                  ? "grid min-w-0 content-start grid-cols-2 gap-x-4 gap-y-3 rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4"
                  : terraformFormClassName
              }
              onSubmit={submitStack}
            >
              <div>
                {step !== 2 && <div className="eyebrow">2 / REGISTER STACK</div>}
                <h3 className={step === 2 ? "mb-0 text-[18px] font-semibold leading-[1.35]" : ""}>
                  {step === 2 ? "Versioned blueprint" : "Prepare a fixed blueprint"}
                </h3>
                <p className={step === 2 ? "mt-2 text-[13px] leading-[1.35] text-ownlayer-muted" : ""}>
                  {step === 2
                    ? "Provision a VPC, EC2 instance and PostgreSQL. This does not deploy your application."
                    : "The versioned blueprint provisions a VPS, VPC and PostgreSQL. It does not configure or deploy your application."}
                </p>
              </div>
              {!connection ? (
                <p className="identity-muted">Verify an AWS connection in this session to prepare a stack.</p>
              ) : (
                <p
                  className={
                    step === 2
                      ? "col-span-full m-0 inline-flex h-8 w-[144px] items-center rounded-[6px] bg-ownlayer-success-subtle px-2 text-[12px] font-medium text-ownlayer-success"
                      : styles.verifiedConnection
                  }
                  role="status"
                >
                  {step === 2
                    ? "✓ AWS verified"
                    : `Verified AWS account ${connection.account_id} · ${connection.region}`}
                </p>
              )}
              <label
                className={
                  step === 2 ? "col-span-full grid gap-[6px] text-[13px] font-medium leading-[1.35]" : ""
                }
              >
                Stack name
                <input
                  className={
                    step === 2
                      ? "h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 text-[14px] font-normal text-ownlayer-text placeholder:text-ownlayer-text"
                      : ""
                  }
                  value={stackName}
                  onChange={(event) => setStackName(event.target.value)}
                  required
                  minLength={2}
                  maxLength={40}
                  pattern="[a-z][a-z0-9-]{1,38}"
                  placeholder={step === 2 ? "atlas-infrastructure" : undefined}
                />
              </label>
              <label
                className={
                  step === 2 ? "col-span-full grid gap-[6px] text-[13px] font-medium leading-[1.35]" : ""
                }
              >
                SSH public key
                <textarea
                  className={
                    step === 2
                      ? "h-[42px] min-h-[42px] w-full resize-none rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 py-2 text-[14px] font-normal text-ownlayer-text placeholder:text-ownlayer-text"
                      : ""
                  }
                  value={sshPublicKey}
                  onChange={(event) => setSshPublicKey(event.target.value)}
                  required
                  rows={1}
                  placeholder={step === 2 ? "ssh-ed25519 AAAA… (example)" : undefined}
                />
                {step === 2 && (
                  <small className="text-[12px] font-normal leading-[1.35] text-ownlayer-muted">
                    Public key only
                  </small>
                )}
              </label>
              <div
                className={
                  step === 2 ? "col-span-full grid grid-cols-2 gap-4 max-[600px]:grid-cols-1" : "contents"
                }
              >
                <label
                  className={
                    step === 2 ? "grid min-w-0 gap-[6px] text-[13px] font-medium leading-[1.35]" : ""
                  }
                >
                  SSH management CIDR
                  <input
                    className={
                      step === 2
                        ? "h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 text-[14px] font-normal text-ownlayer-text placeholder:text-ownlayer-text"
                        : ""
                    }
                    value={managementCidr}
                    onChange={(event) => setManagementCidr(event.target.value)}
                    placeholder="203.0.113.8/32"
                    required
                  />
                </label>
                <label
                  className={
                    step === 2 ? "grid min-w-0 gap-[6px] text-[13px] font-medium leading-[1.35]" : ""
                  }
                >
                  Private network CIDR
                  <input
                    className={
                      step === 2
                        ? "h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 text-[14px] font-normal text-ownlayer-text"
                        : ""
                    }
                    value={networkCidr}
                    onChange={(event) => setNetworkCidr(event.target.value)}
                    required
                  />
                </label>
              </div>
              <div
                className={
                  step === 2 ? "col-span-full grid grid-cols-2 gap-4 max-[600px]:grid-cols-1" : styles.formRow
                }
              >
                <label
                  className={
                    step === 2 ? "grid min-w-0 gap-[6px] text-[13px] font-medium leading-[1.35]" : ""
                  }
                >
                  EC2 instance class
                  <select
                    className={
                      step === 2
                        ? "h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 text-[14px] font-normal text-ownlayer-text"
                        : ""
                    }
                    value={instanceType}
                    onChange={(event) => setInstanceType(event.target.value)}
                  >
                    {["t3.small", "t3.medium", "t3.large", "t4g.small", "t4g.medium"].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
                <label
                  className={
                    step === 2 ? "grid min-w-0 gap-[6px] text-[13px] font-medium leading-[1.35]" : ""
                  }
                >
                  PostgreSQL storage (GiB)
                  <input
                    className={
                      step === 2
                        ? "h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 text-[14px] font-normal text-ownlayer-text"
                        : ""
                    }
                    type="number"
                    value={databaseStorage}
                    onChange={(event) => setDatabaseStorage(event.target.value)}
                    min={20}
                    max={1000}
                    step={1}
                    required
                  />
                </label>
              </div>
              <div className={step === 2 ? "col-span-full flex flex-wrap gap-3" : "contents"}>
                <button
                  className={step === 2 ? "primary-button h-11 w-[242px]" : "primary-button"}
                  disabled={busy || !connection || !stackName || !sshPublicKey || !managementCidr}
                >
                  {busy ? "Registering…" : "Register Terraform stack"}
                </button>
                {step === 2 && (
                  <button
                    className="secondary-button h-11 w-[104px]"
                    type="button"
                    onClick={() => {
                      if (selectedStack) setAddingStack(false);
                      else setShowConnectStep(true);
                    }}
                  >
                    Back
                  </button>
                )}
              </div>
            </form>
          )}
          {selectedStack && !addingStack && !latestRun && (
            <article className="grid content-start gap-[14px] rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4">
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
              <dl className="m-0 grid gap-2 [&>div]:grid [&>div]:grid-cols-[180px_minmax(0,1fr)] [&>div]:gap-3 [&_dt]:text-[13px] [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:text-[14px] [&_dd]:font-medium">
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
                  className="primary-button h-11 w-[176px]"
                  type="button"
                  onClick={() => void createPlan(selectedStack)}
                  disabled={busy || selectedStack.status === "applying"}
                >
                  {busy ? "Creating…" : "Create plan"}
                </button>
                <button
                  className="secondary-button h-11 w-[104px]"
                  type="button"
                  onClick={() => setAddingStack(true)}
                >
                  Back
                </button>
              </div>
            </article>
          )}
          {selectedStack && !addingStack && planReviewOpen && latestRun?.plan_digest && (
            <article className="grid content-start gap-[14px] rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4">
              <div>
                <h2 className="mb-1 text-[18px] font-semibold leading-[1.35]">Sanitized plan summary</h2>
                <p className="mb-0 text-[13px] leading-[1.35] text-ownlayer-muted">
                  Review the plan for the exact registered stack before approving changes.
                </p>
              </div>
              <div className="flex min-h-8 items-center justify-between gap-3">
                <h3 className="mb-0 text-[17px] font-semibold leading-[1.35]">{selectedStack.name}</h3>
                <span className="inline-flex h-8 min-w-[132px] items-center rounded-[6px] bg-ownlayer-success-subtle px-2 text-[12px] font-medium text-ownlayer-success">
                  ✓ Planned
                </span>
              </div>
              <ul className="m-0 grid list-none gap-2 rounded-[12px] border border-ownlayer-border bg-ownlayer-surface-subtle p-4">
                {(latestRun.plan_summary ?? []).map((line, index) => {
                  const createsResource = line.startsWith("Create ");
                  return (
                    <li
                      className="flex min-h-[30px] items-center gap-3 text-[14px] leading-[1.35]"
                      key={`${latestRun.run_id}-${index}`}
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
              <label className="grid gap-[6px] text-[13px] font-medium leading-[1.35]">
                Plan digest
                <input
                  className="h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 text-[14px] font-normal text-ownlayer-text"
                  readOnly
                  aria-label="Plan digest (shortened)"
                  title={latestRun.plan_digest}
                  value={`sha256:${latestRun.plan_digest.slice(0, 4)}…${latestRun.plan_digest.slice(-4)}`}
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
                  checked={Boolean(costAcknowledgements[latestRun.run_id])}
                  onChange={(event) =>
                    setCostAcknowledgements((current) => ({
                      ...current,
                      [latestRun.run_id]: event.target.checked,
                    }))
                  }
                />
                I acknowledge AWS charges may apply.
              </label>
              <div className="flex flex-wrap gap-3">
                <button
                  className="primary-button h-11 w-[192px]"
                  type="button"
                  disabled={busy || !costAcknowledgements[latestRun.run_id]}
                  onClick={() => void approvePlan(selectedStack, latestRun)}
                >
                  {busy ? "Applying…" : "Approve and apply"}
                </button>
                <button
                  className="secondary-button h-11 w-[106px]"
                  type="button"
                  onClick={() => onFocusChange(false)}
                >
                  Back
                </button>
              </div>
            </article>
          )}
          {selectedStack && !addingStack && step === 4 && latestRun && (
            <article className="grid content-start gap-[14px] rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4">
              <div>
                <h2 className="mb-1 text-[18px] font-semibold leading-[1.35]">Apply operation</h2>
                <p className="mb-0 text-[13px] leading-[1.35] text-ownlayer-muted">
                  The cloud provider operation is in progress. Follow the status reported by Ownlayer.
                </p>
              </div>
              <span
                className={`inline-flex h-8 min-w-[148px] items-center rounded-[6px] px-2 text-[12px] font-medium ${latestRun.status === "succeeded" ? "bg-ownlayer-success-subtle text-ownlayer-success" : latestRun.status === "failed" || latestRun.status === "stale" ? "bg-ownlayer-danger-subtle text-ownlayer-danger" : "bg-ownlayer-info-subtle text-ownlayer-info"}`}
              >
                {latestRun.status === "applying" || latestRun.status === "approved"
                  ? `↻ ${runLabel(latestRun.status)}`
                  : runLabel(latestRun.status)}
              </span>
              <dl className="m-0 grid gap-2 [&>div]:grid [&>div]:grid-cols-[180px_minmax(0,1fr)] [&>div]:gap-3 [&_dt]:text-[13px] [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:text-[14px] [&_dd]:font-medium">
                <div>
                  <dt>Stack</dt>
                  <dd>{selectedStack.name}</dd>
                </div>
                <div>
                  <dt>Run status</dt>
                  <dd>{runLabel(latestRun.status)}</dd>
                </div>
                <div>
                  <dt>Reviewed plan</dt>
                  <dd>
                    {latestRun.approved_at && latestRun.plan_digest ? "Digest confirmed" : "Not reported"}
                  </dd>
                </div>
                <div>
                  <dt>Last update</dt>
                  <dd>
                    <time dateTime={latestRun.updated_at}>{formatDate(latestRun.updated_at)}</time>
                  </dd>
                </div>
              </dl>
              {latestRun.error_code && (
                <p className="mb-0 text-[13px] text-ownlayer-danger" role="status">
                  Result: {latestRun.error_code.replaceAll("_", " ")}
                </p>
              )}
              <div
                className={`rounded-[8px] p-[14px] text-[13px] leading-[1.35] text-ownlayer-text ${latestRun.status === "failed" || latestRun.status === "stale" ? "bg-ownlayer-danger-subtle" : latestRun.status === "succeeded" ? "bg-ownlayer-success-subtle" : "bg-ownlayer-info-subtle"}`}
              >
                <strong
                  className={`mb-1.5 block ${latestRun.status === "failed" || latestRun.status === "stale" ? "text-ownlayer-danger" : latestRun.status === "succeeded" ? "text-ownlayer-success" : "text-ownlayer-info"}`}
                >
                  {latestRun.status === "succeeded"
                    ? "Apply completed"
                    : latestRun.status === "failed"
                      ? "Apply failed"
                      : latestRun.status === "stale"
                        ? "Plan expired"
                        : "Infrastructure only"}
                </strong>
                {latestRun.status === "succeeded"
                  ? "The customer-owned infrastructure operation completed. Application delivery remains separate."
                  : latestRun.status === "failed"
                    ? "Review the reported result before requesting another plan."
                    : latestRun.status === "stale"
                      ? "Request a fresh plan before approving infrastructure changes."
                      : "Wait for a terminal apply state. This operation does not configure or deploy your application."}
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  className="secondary-button h-11 w-[150px]"
                  type="button"
                  onClick={() => void refresh()}
                  disabled={loading}
                >
                  Refresh status
                </button>
                <button
                  className="secondary-button h-11 w-[186px]"
                  type="button"
                  onClick={() => onFocusChange(false)}
                >
                  Back to infrastructure
                </button>
              </div>
            </article>
          )}
          {selectedStack &&
            !addingStack &&
            step !== 4 &&
            latestRun &&
            (!planReviewOpen || !latestRun.plan_digest) && (
              <article className={`panel ${styles.stageCard}`}>
                <div className={styles.stackHeading}>
                  <div>
                    <div className="eyebrow">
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
                      <span className={styles.status}>{selectedStack.status.replaceAll("_", " ")}</span>
                    </p>
                  </div>
                  <div className={styles.actions}>
                    {!latestRun && (
                      <button
                        className="primary-button"
                        type="button"
                        onClick={() => void createPlan(selectedStack)}
                        disabled={busy || selectedStack.status === "applying"}
                      >
                        Create plan
                      </button>
                    )}
                    {selectedStack.status !== "disconnected" && (
                      <button
                        className="secondary-button"
                        type="button"
                        onClick={() => void disconnectStack(selectedStack)}
                        disabled={busy || selectedStack.status === "applying" || selectedRuns.some(activeRun)}
                      >
                        Disconnect management
                      </button>
                    )}
                  </div>
                </div>
                {latestRun ? (
                  <section className={styles.run} aria-label={`Terraform run ${latestRun.run_id}`}>
                    <div className={styles.runHeading}>
                      <strong>{runLabel(latestRun.status)}</strong>
                      <time dateTime={latestRun.updated_at}>{formatDate(latestRun.updated_at)}</time>
                    </div>
                    {latestRun.error_code && (
                      <p role="status">Result: {latestRun.error_code.replaceAll("_", " ")}</p>
                    )}
                    {latestRun.plan_summary && (
                      <ul className={styles.planSummary}>
                        {latestRun.plan_summary.map((line, index) => (
                          <li key={`${latestRun.run_id}-${index}`}>{line}</li>
                        ))}
                      </ul>
                    )}
                    {latestRun.plan_digest && (
                      <p className={styles.digest}>
                        Plan digest <code>{latestRun.plan_digest}</code>
                      </p>
                    )}
                    {latestRun.status === "planned" && latestRun.plan_digest && (
                      <div className={styles.approval}>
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
                          className="primary-button"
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
            {step === 1 ? (
              <section className="grid content-start gap-3 rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4">
                <h2 className="mb-0 text-[18px] font-semibold leading-[1.35]">Ownership</h2>
                <p className="mb-0 text-[13px] leading-[1.35] text-ownlayer-muted">
                  Ownlayer verifies your IAM role. Terraform state stays in the customer bucket.
                </p>
                <div className="h-px w-full bg-ownlayer-border" />
                <dl className="m-0 grid gap-0 [&>div]:grid [&>div]:gap-1 [&>div]:border-b [&>div]:border-ownlayer-border [&>div]:py-[10px] [&>div:last-child]:border-0 [&_dt]:text-[12px] [&_dt]:leading-[1.35] [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:text-[14px] [&_dd]:font-medium [&_dd]:leading-[1.35]">
                  <div>
                    <dt>Provider</dt>
                    <dd>AWS</dd>
                  </div>
                  <div>
                    <dt>Region</dt>
                    <dd>{region || "Not selected"}</dd>
                  </div>
                  <div>
                    <dt>Connection</dt>
                    <dd>{connection ? "Verified" : "Not verified"}</dd>
                  </div>
                </dl>
              </section>
            ) : step === 2 ? (
              <section className="grid content-start gap-3 rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4">
                <h2 className="mb-0 text-[18px] font-semibold leading-[1.35]">Fixed blueprint</h2>
                <p className="mb-0 text-[13px] leading-[1.35] text-ownlayer-muted">
                  The stack tracks infrastructure, not your application deployment.
                </p>
                <dl className="m-0 grid gap-0 [&>div]:grid [&>div]:gap-1 [&>div]:border-b [&>div]:border-ownlayer-border [&>div]:py-[10px] [&>div:last-child]:border-0 [&_dt]:text-[12px] [&_dt]:leading-[1.35] [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:text-[14px] [&_dd]:font-medium [&_dd]:leading-[1.35]">
                  <div>
                    <dt>Compute</dt>
                    <dd>EC2 VPS</dd>
                  </div>
                  <div>
                    <dt>Network</dt>
                    <dd>VPC</dd>
                  </div>
                  <div>
                    <dt>Database</dt>
                    <dd>PostgreSQL</dd>
                  </div>
                  <div>
                    <dt>State</dt>
                    <dd>Customer S3 bucket</dd>
                  </div>
                </dl>
              </section>
            ) : selectedStack && step === 4 && latestRun ? (
              <section className="grid content-start gap-3 rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4">
                <h2 className="mb-0 text-[18px] font-semibold leading-[1.35]">Customer-owned resources</h2>
                <p className="mb-0 text-[13px] leading-[1.35] text-ownlayer-muted">
                  Disconnecting management is not the same as destroying infrastructure.
                </p>
                <dl className="m-0 grid gap-0 [&>div]:grid [&>div]:gap-1 [&>div]:border-t [&>div]:border-ownlayer-border [&>div]:py-[10px] [&_dt]:text-[12px] [&_dt]:leading-[1.35] [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:text-[14px] [&_dd]:font-medium [&_dd]:leading-[1.35]">
                  <div>
                    <dt>Provider</dt>
                    <dd>AWS</dd>
                  </div>
                  <div>
                    <dt>Run</dt>
                    <dd>{runLabel(latestRun.status)}</dd>
                  </div>
                  <div>
                    <dt>State storage</dt>
                    <dd>Customer S3</dd>
                  </div>
                  <div>
                    <dt>Charges</dt>
                    <dd>May apply</dd>
                  </div>
                </dl>
              </section>
            ) : selectedStack && planReviewOpen && latestRun?.plan_digest ? (
              <section className="grid content-start gap-3 rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4">
                <h2 className="mb-0 text-[18px] font-semibold leading-[1.35]">Approval details</h2>
                <p className="mb-0 text-[13px] leading-[1.35] text-ownlayer-muted">
                  The backend verifies the reviewed plan digest.
                </p>
                <dl className="m-0 grid gap-0 [&>div]:grid [&>div]:gap-1 [&>div]:border-t [&>div]:border-ownlayer-border [&>div]:py-[10px] [&_dt]:text-[12px] [&_dt]:leading-[1.35] [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:text-[14px] [&_dd]:font-medium [&_dd]:leading-[1.35]">
                  <div>
                    <dt>Stack</dt>
                    <dd>{selectedStack.name}</dd>
                  </div>
                  <div>
                    <dt>Plan</dt>
                    <dd>Planned</dd>
                  </div>
                  <div>
                    <dt>Pricing</dt>
                    <dd>No estimate provided</dd>
                  </div>
                  <div>
                    <dt>Approval</dt>
                    <dd>Explicit acknowledgement</dd>
                  </div>
                </dl>
              </section>
            ) : selectedStack && !latestRun ? (
              <section className="grid content-start gap-3 rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4">
                <h2 className="mb-0 text-[18px] font-semibold leading-[1.35]">Stack registration</h2>
                <p className="mb-0 text-[13px] leading-[1.35] text-ownlayer-muted">
                  No cloud resources have been created by registration.
                </p>
                <dl className="m-0 grid gap-0 [&>div]:grid [&>div]:gap-1 [&>div]:border-t [&>div]:border-ownlayer-border [&>div]:py-[10px] [&_dt]:text-[12px] [&_dt]:leading-[1.35] [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:text-[14px] [&_dd]:font-medium [&_dd]:leading-[1.35]">
                  <div>
                    <dt>Provider</dt>
                    <dd>AWS</dd>
                  </div>
                  <div>
                    <dt>State</dt>
                    <dd>Customer S3</dd>
                  </div>
                  <div>
                    <dt>Next step</dt>
                    <dd>Create plan</dd>
                  </div>
                </dl>
              </section>
            ) : selectedStack ? (
              <section className={`panel ${styles.summaryCard}`}>
                <div className="eyebrow">
                  {latestRun?.status === "planned" ? "APPROVAL DETAILS" : "STACK REGISTRATION"}
                </div>
                <h2>{latestRun?.status === "planned" ? "Reviewed plan" : "Registered stack"}</h2>
                <dl>
                  <div>
                    <dt>Blueprint</dt>
                    <dd>{selectedStack.blueprint}</dd>
                  </div>
                  <div>
                    <dt>Version</dt>
                    <dd>{selectedStack.blueprint_version}</dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd>{selectedStack.status.replaceAll("_", " ")}</dd>
                  </div>
                </dl>
                <p className={styles.costNotice}>
                  AWS charges may apply. Ownlayer does not provide a price estimate.
                </p>
              </section>
            ) : null}
          </aside>
        </div>
      ) : (
        <p className="identity-muted">
          Organization administrators can manage AWS connections and Terraform stacks.
        </p>
      )}

      <div className={stacks.length > 1 ? styles.stackList : "hidden"}>
        <div className={styles.stackListHeading}>
          <h3>{stacks.length ? "Registered infrastructure stack" : "Registered stacks"}</h3>
          {stacks.length > 0 && connection && !addingStack && (
            <button className="secondary-button" type="button" onClick={() => setAddingStack(true)}>
              Register another stack
            </button>
          )}
        </div>
        {!stacks.length ? (
          <p className="identity-muted">No Terraform stacks are registered for this organization.</p>
        ) : (
          stacks
            .filter((stack) => stack.stack_id !== selectedStack?.stack_id)
            .map((stack) => {
              const runs = runsByStack[stack.stack_id] ?? [];
              return (
                <article className={styles.stack} key={stack.stack_id}>
                  <div className={styles.stackHeading}>
                    <div>
                      <h4>{stack.name}</h4>
                      <p>
                        {stack.blueprint} · version {stack.blueprint_version}
                      </p>
                      <p>
                        State: <span className={styles.status}>{stack.status}</span> · Updated{" "}
                        {formatDate(stack.updated_at)}
                      </p>
                    </div>
                    {canManage && stack.status !== "disconnected" && (
                      <div className={styles.actions}>
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => void createPlan(stack)}
                          disabled={busy || stack.status === "applying" || runs.some(activeRun)}
                        >
                          Request plan
                        </button>
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => void disconnectStack(stack)}
                          disabled={busy || stack.status === "applying" || runs.some(activeRun)}
                        >
                          Disconnect management
                        </button>
                      </div>
                    )}
                  </div>
                  {!runs.length ? (
                    <p className="identity-muted">No Terraform plan runs have been recorded.</p>
                  ) : (
                    <div className={styles.runs}>
                      {runs.map((run) => (
                        <section
                          className={styles.run}
                          key={run.run_id}
                          aria-label={`Terraform run ${run.run_id}`}
                        >
                          <div className={styles.runHeading}>
                            <strong>{runLabel(run.status)}</strong>
                            <time dateTime={run.updated_at}>{formatDate(run.updated_at)}</time>
                          </div>
                          {run.error_code && (
                            <p role="status">Result: {run.error_code.replaceAll("_", " ")}</p>
                          )}
                          {run.plan_summary && (
                            <ul className={styles.planSummary}>
                              {run.plan_summary.map((line, index) => (
                                <li key={`${run.run_id}-${index}`}>{line}</li>
                              ))}
                            </ul>
                          )}
                          {run.plan_digest && (
                            <p className={styles.digest}>
                              Plan digest <code>{run.plan_digest}</code>
                            </p>
                          )}
                          {canManage && run.status === "planned" && run.plan_digest && (
                            <div className={styles.approval}>
                              <label>
                                <input
                                  type="checkbox"
                                  checked={Boolean(costAcknowledgements[run.run_id])}
                                  onChange={(event) =>
                                    setCostAcknowledgements((current) => ({
                                      ...current,
                                      [run.run_id]: event.target.checked,
                                    }))
                                  }
                                />
                                I acknowledge that AWS charges will apply. No price estimate is available.
                              </label>
                              <button
                                className="primary-button"
                                type="button"
                                disabled={busy || !costAcknowledgements[run.run_id]}
                                onClick={() => void approvePlan(stack, run)}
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
    </section>
  );
}

function messageOf(cause: unknown, fallback: string) {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "unknown"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}
