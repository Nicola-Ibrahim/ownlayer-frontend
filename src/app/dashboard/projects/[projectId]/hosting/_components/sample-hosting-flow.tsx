"use client";

import { buttonClassName } from "@/components/ui/button";
import { useState } from "react";
import { sampleHostingPreview } from "@/lib/sample/fixtures";

type Frame = "configuration-approval" | "production-approval";

export function SampleHostingFlow({ initialFrame, onClose }: { initialFrame: Frame; onClose: () => void }) {
  const [frame, setFrame] = useState<Frame>(initialFrame);
  const [approvalComplete, setApprovalComplete] = useState(false);
  const configurationApproval = frame === "configuration-approval";

  return (
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10">
      <header className="mb-6 mt-2 flex items-start justify-between gap-[18px] max-[740px]:flex-wrap [&>div>h1]:mb-[7px] [&>div>h1]:text-[29px] [&>div>h1]:font-semibold [&>div>h1]:leading-[35px] [&>div>p]:m-0 [&>div>p]:max-w-[660px] [&>div>p]:text-[13px] [&>div>p]:text-ownlayer-muted">
        <div>
          <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
            SAMPLE WORKSPACE · PREVIEW ONLY
          </div>
          <h1>{configurationApproval ? "Approve configuration changes" : "Development is verified"}</h1>
          <p>
            {configurationApproval
              ? "The customer reviews and merges the generated configuration in GitHub."
              : "Promote the tested immutable artifact after a separate production approval."}
          </p>
        </div>
        <button className={buttonClassName("secondary")} type="button" onClick={onClose}>
          Exit preview
        </button>
      </header>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_250px] items-start gap-6 max-[900px]:grid-cols-1">
        <div className="grid min-w-0 content-start gap-4">
          <ol
            aria-label="Hosting setup progress"
            className="m-0 grid min-w-0 list-none grid-cols-5 gap-2 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4 text-xs max-[700px]:grid-cols-1"
          >
            {["Source code", "Services", "Infrastructure", "Review configuration", "Launch"].map(
              (step, index) => (
                <li
                  key={step}
                  className={
                    index < (configurationApproval ? 3 : 4)
                      ? "text-ownlayer-success"
                      : index === (configurationApproval ? 3 : 4)
                        ? "text-ownlayer-brand"
                        : "text-ownlayer-muted"
                  }
                >
                  <span className="mr-2">
                    {index < (configurationApproval ? 3 : 4) ? "✓" : String(index + 1).padStart(2, "0")}
                  </span>
                  {step}
                </li>
              ),
            )}
          </ol>
          {configurationApproval ? (
            <>
              <section className="rounded-lg border border-ownlayer-border bg-ownlayer-surface p-5">
                <h2 className="m-0 text-[17px] font-semibold">
                  Configuration PR #{sampleHostingPreview.pullRequestNumber}
                </h2>
                <p className="mb-0 mt-2 text-sm text-ownlayer-muted">
                  {sampleHostingPreview.repository} · Awaiting review · Sample data
                </p>
              </section>
              <section className="rounded-lg border border-ownlayer-border bg-ownlayer-surface p-5">
                <h2 className="mb-3 mt-0 text-[17px] font-semibold">Proposed files</h2>
                <ul className="m-0 grid min-w-0 list-none gap-2 p-0 font-mono text-xs text-ownlayer-text">
                  {[
                    ".github/workflows/deploy.yml",
                    "deployment/compose.yaml",
                    "deployment/compose.prod.yaml",
                    "deployment/reverse-proxy.conf",
                  ].map((file) => (
                    <li key={file}>{file}</li>
                  ))}
                </ul>
              </section>
              <section className="rounded-lg border border-ownlayer-border bg-ownlayer-surface p-5">
                <h2 className="m-0 text-[17px] font-semibold">Approval required</h2>
                <p className="mb-0 mt-2 text-sm text-ownlayer-muted">
                  Server preparation starts only after the merged revision has been verified.
                </p>
              </section>
              <div className="flex flex-wrap gap-3">
                <button className={buttonClassName("secondary")} type="button" onClick={onClose}>
                  Back
                </button>
                <button
                  className={buttonClassName("primary")}
                  type="button"
                  onClick={() => setFrame("production-approval")}
                >
                  Simulate approved merge
                </button>
              </div>
            </>
          ) : (
            <>
              <section className="grid min-w-0 max-w-[360px] gap-2 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4">
                <h2 className="m-0 text-[17px] font-semibold">Release {sampleHostingPreview.release}</h2>
                <p className="m-0 text-[13px] text-ownlayer-muted">
                  Commit {sampleHostingPreview.commit} · Development verified
                </p>
                <p className="m-0 text-xs text-ownlayer-muted">
                  {sampleHostingPreview.artifactDigest} · sample
                </p>
                <span className="w-fit rounded-md bg-ownlayer-success-subtle px-2 py-1 text-xs text-ownlayer-success">
                  ✓ Healthy
                </span>
              </section>
              <section className="rounded-lg border border-ownlayer-border bg-ownlayer-surface p-5">
                <h2 className="m-0 text-[17px] font-semibold">Preserve your data</h2>
                <p className="mb-0 mt-2 text-sm text-ownlayer-muted">
                  Deploy to the existing production VPS. No database or infrastructure destruction.
                </p>
              </section>
              <section className="grid min-w-0 max-w-[500px] gap-3 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-5">
                <h2 className="m-0 text-[17px] font-semibold">Approve production promotion</h2>
                <p className="m-0 text-sm text-ownlayer-muted">
                  Deploy the tested artifact. Database storage is preserved. Approval is required.
                </p>
                {approvalComplete ? (
                  <p
                    role="status"
                    className="m-0 rounded-md bg-ownlayer-success-subtle p-3 text-sm text-ownlayer-success"
                  >
                    Sample approval recorded locally. No deployment was sent.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    <button
                      className={buttonClassName("secondary")}
                      type="button"
                      onClick={() => setFrame("configuration-approval")}
                    >
                      Cancel
                    </button>
                    <button
                      className={buttonClassName("primary")}
                      type="button"
                      onClick={() => setApprovalComplete(true)}
                    >
                      Approve
                    </button>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
        <aside className="rounded-lg border border-ownlayer-border bg-ownlayer-surface p-5">
          <h2 className="m-0 text-[17px] font-semibold">Atlas API</h2>
          <p className="mt-2 text-sm text-ownlayer-muted">Customer-owned · Sample</p>
          <p className="mb-0 text-[13px]">
            FastAPI + PostgreSQL
            <br />
            GitHub Actions
          </p>
        </aside>
      </div>
    </div>
  );
}
