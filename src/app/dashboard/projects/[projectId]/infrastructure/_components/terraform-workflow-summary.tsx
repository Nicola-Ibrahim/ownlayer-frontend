import type { TerraformRun, TerraformStack } from "@/lib/api/terraform";
import { terraformRunLabel } from "./terraform-presentation";

type Props = {
  step: number;
  region: string;
  isConnected: boolean;
  selectedStack?: TerraformStack;
  latestRun?: TerraformRun;
  planReviewOpen: boolean;
};

type Summary = {
  title: string;
  description?: string;
  rows: [string, string][];
  rowDividers?: "top" | "bottom";
};

export function TerraformWorkflowSummary({
  step,
  region,
  isConnected,
  selectedStack,
  latestRun,
  planReviewOpen,
}: Props) {
  let summary: Summary | null = null;

  if (step === 1) {
    summary = {
      title: "Ownership",
      description: "Ownlayer verifies your IAM role. Terraform state stays in the customer bucket.",
      rows: [
        ["Provider", "AWS"],
        ["Region", region || "Not selected"],
        ["Connection", isConnected ? "Verified" : "Not verified"],
      ],
      rowDividers: "bottom",
    };
  } else if (step === 2) {
    summary = {
      title: "Fixed blueprint",
      description: "The stack tracks infrastructure, not your application deployment.",
      rows: [
        ["Compute", "EC2 VPS"],
        ["Network", "VPC"],
        ["Database", "PostgreSQL"],
        ["State", "Customer S3 bucket"],
      ],
      rowDividers: "bottom",
    };
  } else if (selectedStack && step === 4 && latestRun) {
    summary = {
      title: "Customer-owned resources",
      description: "Disconnecting management is not the same as destroying infrastructure.",
      rows: [
        ["Provider", "AWS"],
        ["Run", terraformRunLabel(latestRun.status)],
        ["State storage", "Customer S3"],
        ["Charges", "May apply"],
      ],
      rowDividers: "top",
    };
  } else if (selectedStack && planReviewOpen && latestRun?.plan_digest) {
    summary = {
      title: "Approval details",
      description: "The backend verifies the reviewed plan digest.",
      rows: [
        ["Stack", selectedStack.name],
        ["Plan", "Planned"],
        ["Pricing", "No estimate provided"],
        ["Approval", "Explicit acknowledgement"],
      ],
      rowDividers: "top",
    };
  } else if (selectedStack && !latestRun) {
    summary = {
      title: "Stack registration",
      description: "No cloud resources have been created by registration.",
      rows: [
        ["Provider", "AWS"],
        ["State", "Customer S3"],
        ["Next step", "Create plan"],
      ],
      rowDividers: "top",
    };
  } else if (selectedStack) {
    return (
      <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5 grid gap-3">
        <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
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
        <p className="text-ownlayer-warning">
          AWS charges may apply. Ownlayer does not provide a price estimate.
        </p>
      </section>
    );
  }

  if (!summary) return null;

  return (
    <section className="grid min-w-0 content-start gap-3 rounded-xl border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4">
      <h2 className="mb-0 text-lg font-semibold leading-[1.35]">{summary.title}</h2>
      {summary.description && (
        <p className="mb-0 text-[13px] leading-[1.35] text-ownlayer-muted">{summary.description}</p>
      )}
      {step === 1 && <div className="h-px w-full bg-ownlayer-border" />}
      <dl
        className={`m-0 grid min-w-0 gap-0 [&>div]:grid [&>div]:gap-1 [&>div]:py-[10px] [&_dt]:text-xs [&_dt]:leading-[1.35] [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:text-sm [&_dd]:font-medium [&_dd]:leading-[1.35] ${summary.rowDividers === "bottom" ? "[&>div]:border-b [&>div]:border-ownlayer-border [&>div:last-child]:border-0" : "[&>div]:border-t [&>div]:border-ownlayer-border"}`}
      >
        {summary.rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
