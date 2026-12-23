"use client";

import { buttonClassName } from "@/components/ui/button";
import { useState, type FormEvent } from "react";
import { connectAwsAccount } from "@/lib/api/terraform";
import type { VerifiedAwsConnection } from "@/lib/api/terraform";
import { terraformFormClassName } from "./terraform-presentation";

export function TerraformConnectionForm({
  organizationId,
  connection,
  region,
  onRegionChange,
  step,
  busy,
  onBusyChange,
  onConnected,
  onError,
  onNotice,
  onCancel,
}: {
  organizationId: string;
  connection: VerifiedAwsConnection | null;
  region: string;
  onRegionChange: (region: string) => void;
  step: number;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onConnected: (connection: VerifiedAwsConnection) => void;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
  onCancel: () => void;
}) {
  const [roleArn, setRoleArn] = useState(connection?.role_arn ?? "");
  const [externalId, setExternalId] = useState("");
  const [stateBucket, setStateBucket] = useState(connection?.state_bucket ?? "");
  const [statePrefix, setStatePrefix] = useState(connection?.state_key_prefix ?? "ownlayer/atlas");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!organizationId) return;
    onBusyChange(true);
    onError("");
    onNotice("");
    try {
      const verified = await connectAwsAccount(organizationId, {
        role_arn: roleArn.trim(),
        external_id: externalId,
        region: region.trim(),
        state_bucket: stateBucket.trim(),
        state_key_prefix: statePrefix.trim(),
      });
      onConnected(verified);
      setRoleArn(verified.role_arn);
      setStateBucket(verified.state_bucket);
      setStatePrefix(verified.state_key_prefix);
      onNotice(`AWS account ${verified.account_id} verified. Create a stack using this connection.`);
    } catch (cause) {
      onError(cause instanceof Error && cause.message ? cause.message : "Could not verify the AWS account");
    } finally {
      setExternalId("");
      onBusyChange(false);
    }
  }

  return (
    <form
      className={
        step === 1
          ? "grid min-w-0 content-start grid-cols-2 gap-x-4 gap-y-3 rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4"
          : terraformFormClassName
      }
      onSubmit={submit}
    >
      <div>
        {step !== 1 && (
          <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
            1 / VERIFY ACCOUNT
          </div>
        )}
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
          step === 1 ? "col-span-full grid min-w-0 gap-[6px] text-[13px] font-medium leading-[1.35]" : ""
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
        <div className="col-span-full grid min-w-0 grid-cols-2 gap-4 max-[600px]:grid-cols-1">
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
              onChange={(event) => onRegionChange(event.target.value)}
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
              onChange={(event) => onRegionChange(event.target.value)}
              required
              maxLength={40}
            />
          </label>
        </>
      )}
      <label
        className={
          step === 1 ? "col-span-full grid min-w-0 gap-[6px] text-[13px] font-medium leading-[1.35]" : ""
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
          step === 1 ? "col-span-full grid min-w-0 gap-[6px] text-[13px] font-medium leading-[1.35]" : ""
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
          step === 1 ? "col-span-full flex flex-wrap gap-3 border-t border-ownlayer-border pt-4" : "contents"
        }
      >
        <button
          className={step === 1 ? buttonClassName("primary", "h-11 w-[224px]") : buttonClassName("primary")}
          disabled={busy || !roleArn || externalId.length < 16 || !region || !stateBucket || !statePrefix}
        >
          {busy ? "Verifying…" : "Verify AWS connection"}
        </button>
        {step === 1 && (
          <button className={buttonClassName("secondary", "h-11 w-[100px]")} type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
