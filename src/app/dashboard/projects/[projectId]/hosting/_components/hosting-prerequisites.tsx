import { buttonClassName } from "@/components/ui/button";
import Link from "next/link";
import type { CustomerServer } from "@/lib/api/infrastructure";

export type HostingSampleFrame = "configuration-approval" | "production-approval";

export function HostingPrerequisites({
  projectId,
  projectName,
  servers,
  serviceCount,
  sampleMode,
  onContinue,
  onSampleFrame,
}: {
  projectId: string;
  projectName: string;
  servers: CustomerServer[];
  serviceCount: number;
  sampleMode: boolean;
  onContinue: () => void;
  onSampleFrame: (frame: HostingSampleFrame) => void;
}) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,2fr)_minmax(250px,0.98fr)] items-start gap-6 max-[760px]:grid-cols-1 max-[760px]:gap-4">
      <section
        className="m-0 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-6 max-[760px]:p-4 [&>h2]:m-0 [&>h2]:text-[17px] [&>h2]:font-semibold [&>p]:mt-3 [&>p]:text-[13px] [&>p]:leading-[19px] [&>p]:text-ownlayer-muted [&>ol]:mt-2 [&>ol]:grid [&>ol]:list-none [&>ol]:p-0 [&>button]:min-h-11 [&>button]:min-w-[208px] max-[760px]:[&>button]:w-full"
        aria-labelledby="preflight-heading"
      >
        <h2 id="preflight-heading">Start with your source</h2>
        <p className="mb-0">
          Connect an authorized repository, inspect the source and configure a deployable service.
        </p>
        <ol>
          <li className="flex min-h-14 items-center justify-between gap-4 border-b border-ownlayer-border py-[10px] max-[760px]:items-start max-[760px]:flex-col">
            <div>
              <h3 className="m-0 text-[13px] font-semibold">1. Connect source control</h3>
              <p className="mb-0 mt-1.5 text-xs leading-[17px] text-ownlayer-muted">
                Choose an existing repository through the GitHub App.
              </p>
            </div>
            <Link
              className={buttonClassName("primary", "min-h-11 min-w-[158px] max-[760px]:w-full")}
              href={`/dashboard/projects/${projectId}/integrations`}
            >
              Connect GitHub
            </Link>
          </li>
          <li className="flex min-h-14 items-center justify-between gap-4 border-b border-ownlayer-border py-[10px] max-[760px]:items-start max-[760px]:flex-col">
            <div>
              <h3 className="m-0 text-[13px] font-semibold">2. Configure a service</h3>
              <p className="mb-0 mt-1.5 text-xs leading-[17px] text-ownlayer-muted">
                Review the source inspection and register its runtime.
              </p>
            </div>
            <Link
              className={buttonClassName("secondary", "min-h-11 min-w-[158px] max-[760px]:w-full")}
              href={`/dashboard/projects/${projectId}/services`}
            >
              Open services
            </Link>
          </li>
          <li className="flex min-h-14 items-center justify-between gap-4 border-b border-ownlayer-border py-[10px] max-[760px]:items-start max-[760px]:flex-col">
            <div>
              <h3 className="m-0 text-[13px] font-semibold">3. Verify your servers</h3>
              <p className="mb-0 mt-1.5 text-xs leading-[17px] text-ownlayer-muted">
                Register and verify separate development and production VPS.
              </p>
            </div>
            <Link
              className={buttonClassName("secondary", "min-h-11 min-w-[158px] max-[760px]:w-full")}
              href={`/dashboard/projects/${projectId}/infrastructure`}
            >
              Infrastructure
            </Link>
          </li>
        </ol>
        <div className="my-[14px] grid min-w-0 gap-1.5 rounded-md bg-ownlayer-surface-raised px-[14px] py-3 text-xs">
          <strong className="text-ownlayer-brand">Before hosting setup</strong>
          <p className="m-0 leading-[18px] text-ownlayer-muted">
            A completed source inspection, service and two verified customer servers are required.
          </p>
        </div>
        <button className={buttonClassName("primary")} type="button" onClick={onContinue}>
          Continue to blueprint
        </button>
        {sampleMode && (
          <div className="mt-3 flex flex-wrap gap-2 border-t border-ownlayer-border pt-3">
            <span className="w-full text-xs text-ownlayer-muted">Preview later workflow frames</span>
            <button
              className={buttonClassName("secondary")}
              type="button"
              onClick={() => onSampleFrame("configuration-approval")}
            >
              Configuration approval
            </button>
            <button
              className={buttonClassName("secondary")}
              type="button"
              onClick={() => onSampleFrame("production-approval")}
            >
              Production approval
            </button>
          </div>
        )}
      </section>
      <aside
        className="m-0 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-6 max-[760px]:p-4 [&>h2]:m-0 [&>h2]:text-[17px] [&>h2]:font-semibold [&>p]:mt-3 [&>p]:text-[13px] [&>p]:leading-[19px] [&>p]:text-ownlayer-muted [&>dl]:mt-[14px]"
        aria-labelledby="project-context-heading"
      >
        <h2 id="project-context-heading">Project context</h2>
        <p>Ownlayer prepares infrastructure you already control.</p>
        <dl>
          <div>
            <dt className="text-[11px] text-ownlayer-muted">Project</dt>
            <dd className="m-0 text-[13px]">{projectName}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-ownlayer-muted">Hosting</dt>
            <dd className="m-0 text-[13px]">
              {servers.find((server) => server.status === "verified")?.name ?? "Customer VPS"}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-ownlayer-muted">Delivery</dt>
            <dd className="m-0 text-[13px]">{serviceCount ? "GitHub Actions" : "Not configured"}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-ownlayer-muted">Configuration</dt>
            <dd className="m-0 text-[13px]">Not reviewed</dd>
          </div>
        </dl>
      </aside>
    </div>
  );
}
