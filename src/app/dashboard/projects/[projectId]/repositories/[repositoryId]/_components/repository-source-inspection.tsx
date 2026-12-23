import { alertClassName, noticeClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import { requestFormClassName } from "@/components/ui/form-layout";
import type { FormEvent } from "react";
import Link from "next/link";
import type { ProjectRepository } from "@/lib/api/contracts";
import type { SourcePreparation } from "@/lib/api/repositories";

export function RepositorySourceInspection({
  projectId,
  repository,
  preparation,
  preparationError,
  preparationLoading,
  sourceRef,
  applicationModule,
  manifestPath,
  onSourceRefChange,
  onApplicationModuleChange,
  onManifestPathChange,
  onInspect,
  onSubmit,
}: {
  projectId: string;
  repository: ProjectRepository;
  preparation: SourcePreparation | null;
  preparationError: string;
  preparationLoading: boolean;
  sourceRef: string;
  applicationModule: string;
  manifestPath: string;
  onSourceRefChange: (value: string) => void;
  onApplicationModuleChange: (value: string) => void;
  onManifestPathChange: (value: string) => void;
  onInspect: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const inspection = preparation?.inspection;
  const pending = preparation?.status === "pending" || preparation?.status === "running";
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,2.045fr)_minmax(250px,1fr)] items-start gap-6 max-[1100px]:grid-cols-1">
      <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none min-w-0 p-6">
        <header className="mb-0 flex flex-col items-start gap-1.5">
          <div>
            <h2>Detected configuration</h2>
            <p>Review the source inspection before configuring a service.</p>
          </div>
        </header>
        {inspection && (
          <span className="mt-3 inline-flex h-8 w-[184px] items-center rounded-md bg-ownlayer-success-subtle px-2 text-xs text-ownlayer-success">
            ✓ Inspection complete
          </span>
        )}
        {preparationError && (
          <p className={alertClassName("error")} role="alert">
            {preparationError}
          </p>
        )}
        {preparationLoading && !preparation && <p role="status">Loading source inspection…</p>}
        {inspection ? (
          <>
            <dl className="my-4 grid min-w-0 grid-cols-2 gap-4 max-[460px]:grid-cols-1 [&>div]:min-h-20 [&>div]:min-w-0 [&>div]:rounded-xl [&>div]:border [&>div]:border-ownlayer-border [&>div]:bg-ownlayer-surface-subtle [&>div]:p-[14px] [&_dt]:text-xs [&_dt]:text-ownlayer-muted [&_dd]:mt-1.5 [&_dd]:[overflow-wrap:anywhere] [&_dd]:text-sm">
              <div>
                <dt>Repository</dt>
                <dd>{repository.slug}</dd>
              </div>
              <div>
                <dt>Revision</dt>
                <dd>
                  {repository.default_branch} · {inspection.commit_sha.slice(0, 7)}
                </dd>
              </div>
              <div>
                <dt>Framework</dt>
                <dd>{inspection.detected_frameworks.join(", ") || inspection.application_type}</dd>
              </div>
              <div>
                <dt>Manifest</dt>
                <dd>{inspection.dependency_manifest_paths[0] ?? "Not detected"}</dd>
              </div>
              <div>
                <dt>Application module</dt>
                <dd>{inspection.application_module ?? "Not detected"}</dd>
              </div>
              <div>
                <dt>Dockerfile</dt>
                <dd>
                  {inspection.dockerfile_paths[0]
                    ? `Detected · ${inspection.dockerfile_paths[0]}`
                    : "Not detected"}
                </dd>
              </div>
            </dl>
            {inspection.warnings.length ? (
              <div className={noticeClassName()}>
                <strong>Inspection warnings</strong>
                <ul>
                  {inspection.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="mb-[14px] rounded-lg bg-ownlayer-info-subtle p-3 [&>strong]:text-[11px] [&>strong]:text-ownlayer-info [&>p]:mt-[5px] [&>p]:text-[11px] [&>p]:leading-[1.4]">
                <strong>Review source before generating configuration</strong>
                <p className="mb-0">
                  Keep the existing Dockerfile. Enter missing values explicitly if inspection is ambiguous.
                </p>
              </div>
            )}
            <div className="flex flex-wrap gap-2 max-[700px]:grid max-[700px]:grid-cols-1">
              <Link
                className={buttonClassName("primary", "h-11 w-[198px] max-[700px]:w-[min(198px,100%)]")}
                href={`/dashboard/projects/${projectId}/services`}
              >
                Configure service
              </Link>
              <button
                className={buttonClassName("secondary", "h-11 w-[132px] max-[700px]:w-full")}
                disabled={preparationLoading || pending}
                onClick={onInspect}
              >
                {preparationLoading ? "Inspecting…" : "Inspect again"}
              </button>
            </div>
            <details className="mt-[14px] border-t border-ownlayer-border pt-3 [&>summary]:cursor-pointer [&>summary]:text-xs [&>summary]:text-ownlayer-muted [&[open]>summary]:mb-3">
              <summary>Inspect a custom revision</summary>
              <SourceRevisionForm
                repository={repository}
                sourceRef={sourceRef}
                applicationModule={applicationModule}
                manifestPath={manifestPath}
                preparationLoading={preparationLoading}
                pending={pending}
                onSourceRefChange={onSourceRefChange}
                onApplicationModuleChange={onApplicationModuleChange}
                onManifestPathChange={onManifestPathChange}
                onSubmit={onSubmit}
                showIntro={false}
                variant="secondary"
                buttonLabel="Inspect source revision"
              />
            </details>
          </>
        ) : (
          <SourceRevisionForm
            repository={repository}
            sourceRef={sourceRef}
            applicationModule={applicationModule}
            manifestPath={manifestPath}
            preparationLoading={preparationLoading}
            pending={pending}
            onSourceRefChange={onSourceRefChange}
            onApplicationModuleChange={onApplicationModuleChange}
            onManifestPathChange={onManifestPathChange}
            onSubmit={onSubmit}
            showIntro
            variant="primary"
            buttonLabel="Inspect source revision"
          />
        )}
      </section>
      <aside className="min-w-0 rounded-xl border border-ownlayer-border bg-ownlayer-surface p-6 [&>h2]:m-0 [&>h2]:text-lg [&>p]:mt-1.5 [&>p]:text-[13px] [&>p]:leading-[1.45] [&>p]:text-ownlayer-muted [&>dl]:mt-[14px] [&>dl]:grid [&>dl]:gap-3 [&>dl>div]:border-t [&>dl>div]:border-ownlayer-border [&>dl>div]:pt-[10px] [&_dt]:text-xs [&_dt]:text-ownlayer-muted [&_dd]:mt-1 [&_dd]:[overflow-wrap:anywhere] [&_dd]:text-sm">
        <h2>Source preparation</h2>
        <p className="mb-0">The inspection result belongs to a repository revision.</p>
        <dl className="mb-0">
          <div>
            <dt>Revision</dt>
            <dd>{inspection?.commit_sha.slice(0, 7) ?? repository.default_branch}</dd>
          </div>
          <div>
            <dt>State</dt>
            <dd>
              {preparation?.status === "succeeded" ? "Completed" : (preparation?.status ?? "Not inspected")}
            </dd>
          </div>
          <div>
            <dt>Next step</dt>
            <dd>Configure service</dd>
          </div>
        </dl>
      </aside>
    </div>
  );
}

function SourceRevisionForm({
  repository,
  sourceRef,
  applicationModule,
  manifestPath,
  preparationLoading,
  pending,
  onSourceRefChange,
  onApplicationModuleChange,
  onManifestPathChange,
  onSubmit,
  showIntro,
  variant,
  buttonLabel,
}: {
  repository: ProjectRepository;
  sourceRef: string;
  applicationModule: string;
  manifestPath: string;
  preparationLoading: boolean;
  pending: boolean;
  onSourceRefChange: (value: string) => void;
  onApplicationModuleChange: (value: string) => void;
  onManifestPathChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  showIntro: boolean;
  variant: "primary" | "secondary";
  buttonLabel: string;
}) {
  return (
    <form className={requestFormClassName()} onSubmit={onSubmit}>
      {showIntro && (
        <p>
          Inspect a revision for frameworks, manifests, Dockerfiles and delivery configuration. Source files
          remain in your repository.
        </p>
      )}
      <label>
        Git reference
        <input
          required
          maxLength={255}
          value={sourceRef || repository.default_branch}
          onChange={(event) => onSourceRefChange(event.target.value)}
        />
      </label>
      <label>
        Application entry point{" "}
        <span className="field-hint">Optional. Use module:app if detection is ambiguous.</span>
        <input
          maxLength={255}
          placeholder="app.main:app"
          value={applicationModule}
          onChange={(event) => onApplicationModuleChange(event.target.value)}
        />
      </label>
      <label>
        Dependency manifest path <span className="field-hint">Optional repository-relative path.</span>
        <input
          maxLength={255}
          placeholder="pyproject.toml"
          value={manifestPath}
          onChange={(event) => onManifestPathChange(event.target.value)}
        />
      </label>
      <button
        className={variant === "primary" ? buttonClassName("primary") : buttonClassName("secondary")}
        disabled={preparationLoading || pending}
      >
        {preparationLoading ? "Inspecting…" : buttonLabel}
      </button>
    </form>
  );
}
