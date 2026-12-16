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
  const [roleArn, setRoleArn] = useState("");
  const [externalId, setExternalId] = useState("");
  const [region, setRegion] = useState("");
  const [stateBucket, setStateBucket] = useState("");
  const [statePrefix, setStatePrefix] = useState("ownlayer/state");
  const [stackName, setStackName] = useState("");
  const [sshPublicKey, setSshPublicKey] = useState("");
  const [managementCidr, setManagementCidr] = useState("");
  const [networkCidr, setNetworkCidr] = useState("10.240.0.0/16");
  const [instanceType, setInstanceType] = useState("t3.medium");
  const [databaseStorage, setDatabaseStorage] = useState("100");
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
      setRoleArn("");
      setExternalId("");
      setRegion("");
      setStateBucket("");
      setStatePrefix("ownlayer/state");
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
      <section className={`panel ${styles.unavailable}`} aria-labelledby="terraform-heading">
        <div>
          <div className="eyebrow">OPTIONAL CLOUD INFRASTRUCTURE</div>
          <h2 id="terraform-heading">AWS Terraform</h2>
          <p>
            This feature is not enabled for this Ownlayer deployment. VPS management remains available above.
          </p>
        </div>
      </section>
    );
  }

  if (!isFocused) {
    return (
      <section className={`panel ${styles.overview}`} aria-labelledby="terraform-heading">
        <div>
          <div className="eyebrow">OPTIONAL CLOUD INFRASTRUCTURE</div>
          <h2 id="terraform-heading">AWS Terraform</h2>
          <p>Provision customer owned infrastructure with a reviewed, fixed Ownlayer blueprint.</p>
        </div>
        {featureState === "error" ? (
          <div className={styles.overviewError}>
            <p role="alert">{error || "AWS infrastructure is unavailable."}</p>
            <button className="secondary-button" type="button" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : (
          <button className="secondary-button" type="button" onClick={() => onFocusChange(true)}>
            Open AWS Terraform
          </button>
        )}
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
  const step =
    !connection && !selectedStack
      ? 1
      : !selectedStack
        ? 2
        : latestRun && applyingStatuses.includes(latestRun.status)
          ? 4
          : 3;

  return (
    <section className={`panel ${styles.panel}`} aria-labelledby="terraform-heading">
      <header className={styles.heading}>
        <div>
          <div className="eyebrow">INFRASTRUCTURE / AWS TERRAFORM</div>
          <h1 id="terraform-heading">
            {step === 1
              ? "Connect AWS role"
              : step === 2
                ? "Prepare infrastructure stack"
                : latestRun?.status === "planned"
                  ? "Review Terraform plan"
                  : latestRun
                    ? "Terraform apply status"
                    : "Registered infrastructure stack"}
          </h1>
          <p>
            Use a verified customer IAM role and your own S3 state bucket. Plans show a sanitized summary; AWS
            charges may apply and no price estimate is provided.
          </p>
        </div>
        <div className={styles.headingActions}>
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
      </header>
      <ol className={styles.steps} aria-label="AWS Terraform setup progress">
        {["Verify account", "Register stack", "Review plan", "Apply"].map((label, index) => (
          <li
            key={label}
            aria-current={step === index + 1 ? "step" : undefined}
            className={step > index + 1 ? styles.stepComplete : step === index + 1 ? styles.stepCurrent : ""}
          >
            <span>{step > index + 1 ? "✓" : index + 1}</span>
            {label}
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
        <div className={styles.setupGrid}>
          {(!stacks.length || addingStack) && !connection && (
            <form className={`panel ${styles.form}`} onSubmit={submitConnection}>
              <div>
                <div className="eyebrow">1 / VERIFY ACCOUNT</div>
                <h3>Connect an AWS role</h3>
                <p>Ownlayer verifies the role and bucket before it saves the connection reference.</p>
              </div>
              <label>
                IAM role ARN
                <input
                  value={roleArn}
                  onChange={(event) => setRoleArn(event.target.value)}
                  required
                  maxLength={640}
                />
              </label>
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
              <label>
                Customer S3 state bucket
                <input
                  value={stateBucket}
                  onChange={(event) => setStateBucket(event.target.value)}
                  required
                  maxLength={63}
                />
              </label>
              <label>
                State key prefix
                <input
                  value={statePrefix}
                  onChange={(event) => setStatePrefix(event.target.value)}
                  required
                  maxLength={500}
                />
              </label>
              <button
                className="primary-button"
                disabled={
                  busy || !roleArn || externalId.length < 16 || !region || !stateBucket || !statePrefix
                }
              >
                {busy ? "Verifying…" : "Verify AWS connection"}
              </button>
            </form>
          )}
          {connection && (!stacks.length || addingStack) && (
            <form className={`panel ${styles.form}`} onSubmit={submitStack}>
              <div>
                <div className="eyebrow">2 / REGISTER STACK</div>
                <h3>Prepare a fixed blueprint</h3>
                <p>
                  The versioned blueprint provisions a VPS, VPC and PostgreSQL. It does not configure or
                  deploy your application.
                </p>
              </div>
              {!connection ? (
                <p className="identity-muted">Verify an AWS connection in this session to prepare a stack.</p>
              ) : (
                <p className={styles.verifiedConnection} role="status">
                  Verified AWS account <code>{connection.account_id}</code> · {connection.region}
                </p>
              )}
              <label>
                Stack name
                <input
                  value={stackName}
                  onChange={(event) => setStackName(event.target.value)}
                  required
                  minLength={2}
                  maxLength={40}
                  pattern="[a-z][a-z0-9-]{1,38}"
                />
              </label>
              <label>
                SSH public key
                <textarea
                  value={sshPublicKey}
                  onChange={(event) => setSshPublicKey(event.target.value)}
                  required
                  rows={3}
                />
              </label>
              <label>
                SSH management CIDR
                <input
                  value={managementCidr}
                  onChange={(event) => setManagementCidr(event.target.value)}
                  placeholder="203.0.113.8/32"
                  required
                />
              </label>
              <label>
                Private network CIDR
                <input
                  value={networkCidr}
                  onChange={(event) => setNetworkCidr(event.target.value)}
                  required
                />
              </label>
              <div className={styles.formRow}>
                <label>
                  EC2 instance class
                  <select value={instanceType} onChange={(event) => setInstanceType(event.target.value)}>
                    {["t3.small", "t3.medium", "t3.large", "t4g.small", "t4g.medium"].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
                <label>
                  PostgreSQL storage (GiB)
                  <input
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
              <button
                className="primary-button"
                disabled={busy || !connection || !stackName || !sshPublicKey || !managementCidr}
              >
                {busy ? "Registering…" : "Register Terraform stack"}
              </button>
            </form>
          )}
          {selectedStack && !addingStack && (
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
          <aside className={styles.workflowSummary} aria-label="Terraform workflow details">
            {step === 1 ? (
              <section className={`panel ${styles.summaryCard}`}>
                <div className="eyebrow">OWNERSHIP</div>
                <h2>Customer AWS account</h2>
                <dl>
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
                    <dd>Not verified</dd>
                  </div>
                  <div>
                    <dt>State storage</dt>
                    <dd>Customer S3 bucket</dd>
                  </div>
                </dl>
                <p>The role and state bucket are verified by the backend before a connection is saved.</p>
              </section>
            ) : step === 2 ? (
              <section className={`panel ${styles.summaryCard}`}>
                <div className="eyebrow">FIXED BLUEPRINT</div>
                <h2>Ownlayer VPS + PostgreSQL</h2>
                <dl>
                  <div>
                    <dt>Blueprint</dt>
                    <dd>aws-fastapi-vps-postgresql</dd>
                  </div>
                  <div>
                    <dt>Version</dt>
                    <dd>1</dd>
                  </div>
                  <div>
                    <dt>Account</dt>
                    <dd>{connection?.account_id ?? "Verified"}</dd>
                  </div>
                  <div>
                    <dt>Region</dt>
                    <dd>{connection?.region ?? region}</dd>
                  </div>
                </dl>
                <p>
                  Creates customer owned AWS resources. Application source and delivery are configured
                  separately.
                </p>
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

      <div className={styles.stackList}>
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
