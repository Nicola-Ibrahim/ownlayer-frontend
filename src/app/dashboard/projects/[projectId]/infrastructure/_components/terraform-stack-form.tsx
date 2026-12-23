"use client";

import { buttonClassName } from "@/components/ui/button";
import { useState, type FormEvent } from "react";
import { createTerraformStack } from "@/lib/api/terraform";
import type { TerraformStack, VerifiedAwsConnection } from "@/lib/api/terraform";
import { terraformFormClassName } from "./terraform-presentation";

export function TerraformStackForm({
  organizationId,
  connection,
  step,
  busy,
  onBusyChange,
  onCreated,
  onError,
  onNotice,
  onBack,
}: {
  organizationId: string;
  connection: VerifiedAwsConnection | null;
  step: number;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onCreated: (stack: TerraformStack) => void;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
  onBack: () => void;
}) {
  const [stackName, setStackName] = useState("");
  const [sshPublicKey, setSshPublicKey] = useState("");
  const [managementCidr, setManagementCidr] = useState("");
  const [networkCidr, setNetworkCidr] = useState("10.20.0.0/16");
  const [instanceType, setInstanceType] = useState("t3.small");
  const [databaseStorage, setDatabaseStorage] = useState("20");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!organizationId || !connection) return;
    onBusyChange(true);
    onError("");
    onNotice("");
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
      onCreated(created);
      onNotice(`${created.name} registered. Request a plan to review proposed infrastructure changes.`);
    } catch (cause) {
      onError(
        cause instanceof Error && cause.message ? cause.message : "Could not register the Terraform stack",
      );
    } finally {
      onBusyChange(false);
    }
  }

  return (
    <form
      className={
        step === 2
          ? "grid min-w-0 content-start grid-cols-2 gap-x-4 gap-y-3 rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4"
          : terraformFormClassName
      }
      onSubmit={submit}
    >
      <div>
        {step !== 2 && (
          <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
            2 / REGISTER STACK
          </div>
        )}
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
              : "rounded-md border border-ownlayer-success/30 bg-ownlayer-success/10 p-[9px]"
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
          step === 2 ? "col-span-full grid min-w-0 gap-[6px] text-[13px] font-medium leading-[1.35]" : ""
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
          step === 2 ? "col-span-full grid min-w-0 gap-[6px] text-[13px] font-medium leading-[1.35]" : ""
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
          step === 2 ? "col-span-full grid min-w-0 grid-cols-2 gap-4 max-[600px]:grid-cols-1" : "contents"
        }
      >
        <label className={step === 2 ? "grid min-w-0 gap-[6px] text-[13px] font-medium leading-[1.35]" : ""}>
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
        <label className={step === 2 ? "grid min-w-0 gap-[6px] text-[13px] font-medium leading-[1.35]" : ""}>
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
          step === 2
            ? "col-span-full grid grid-cols-2 gap-4 max-[600px]:grid-cols-1"
            : "grid grid-cols-2 gap-2.5 max-[560px]:grid-cols-1"
        }
      >
        <label className={step === 2 ? "grid min-w-0 gap-[6px] text-[13px] font-medium leading-[1.35]" : ""}>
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
        <label className={step === 2 ? "grid min-w-0 gap-[6px] text-[13px] font-medium leading-[1.35]" : ""}>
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
          className={step === 2 ? buttonClassName("primary", "h-11 w-[242px]") : buttonClassName("primary")}
          disabled={busy || !connection || !stackName || !sshPublicKey || !managementCidr}
        >
          {busy ? "Registering…" : "Register Terraform stack"}
        </button>
        {step === 2 && (
          <button className={buttonClassName("secondary", "h-11 w-[104px]")} type="button" onClick={onBack}>
            Back
          </button>
        )}
      </div>
    </form>
  );
}
