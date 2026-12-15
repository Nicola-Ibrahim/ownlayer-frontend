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

export function TerraformManager() {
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

  return (
    <section className={`panel ${styles.panel}`} aria-labelledby="terraform-heading">
      <header className={styles.heading}>
        <div>
          <div className="eyebrow">OPTIONAL / CUSTOMER AWS ACCOUNT</div>
          <h2 id="terraform-heading">AWS Terraform</h2>
          <p>
            Use a verified customer IAM role and your own S3 state bucket. Plans show a sanitized summary; AWS
            charges may apply and no price estimate is provided.
          </p>
        </div>
        <button className="secondary-button" type="button" onClick={() => void refresh()} disabled={loading}>
          Refresh
        </button>
      </header>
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
              disabled={busy || !roleArn || externalId.length < 16 || !region || !stateBucket || !statePrefix}
            >
              {busy ? "Verifying…" : "Verify AWS connection"}
            </button>
          </form>
          <form className={`panel ${styles.form}`} onSubmit={submitStack}>
            <div>
              <div className="eyebrow">2 / REGISTER STACK</div>
              <h3>Prepare a fixed blueprint</h3>
              <p>
                The versioned blueprint provisions a VPS, VPC and PostgreSQL. It does not configure or deploy
                your application.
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
              <input value={networkCidr} onChange={(event) => setNetworkCidr(event.target.value)} required />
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
        </div>
      ) : (
        <p className="identity-muted">
          Organization administrators can manage AWS connections and Terraform stacks.
        </p>
      )}

      <div className={styles.stackList}>
        <h3>Registered stacks</h3>
        {!stacks.length ? (
          <p className="identity-muted">No Terraform stacks are registered for this organization.</p>
        ) : (
          stacks.map((stack) => {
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
                        {run.error_code && <p role="status">Result: {run.error_code.replaceAll("_", " ")}</p>}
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
