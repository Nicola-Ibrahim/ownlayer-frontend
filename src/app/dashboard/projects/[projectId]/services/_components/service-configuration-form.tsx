"use client";

import { alertClassName, noticeClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { createProjectService } from "@/lib/api/services";
import type { DeploymentSpecification, ProjectService } from "@/lib/api/services";
import type { ProjectRepository } from "@/lib/api/contracts";

const cpuOptions = [250, 500, 1000, 2000];
const memoryOptions = [256, 512, 1024, 2048];

export function ServiceConfigurationForm({
  projectId,
  repositories,
  projectRole,
  projectName,
  organizationName,
  onCreated,
}: {
  projectId: string;
  repositories: ProjectRepository[];
  projectRole: string | null;
  projectName: string;
  organizationName: string;
  onCreated: (service: ProjectService) => void;
}) {
  const eligibleRepositories = useMemo(
    () =>
      projectRole === "admin"
        ? repositories
        : projectRole === "developer"
          ? repositories.filter((repository) => repository.capabilities?.role === "editor")
          : [],
    [projectRole, repositories],
  );
  const [repositoryId, setRepositoryId] = useState("");
  const [serviceNameDraft, setServiceNameDraft] = useState<string | null>(null);
  const [dockerfile, setDockerfile] = useState("Dockerfile");
  const [buildContext, setBuildContext] = useState(".");
  const [port, setPort] = useState("8000");
  const [healthPath, setHealthPath] = useState("/health");
  const [cpu, setCpu] = useState("500");
  const [memory, setMemory] = useState("512");
  const [postgresVersion, setPostgresVersion] = useState("");
  const [previewLifetime, setPreviewLifetime] = useState("0");
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selectedRepository =
    eligibleRepositories.find((repository) => repository.id === repositoryId) ??
    eligibleRepositories[0] ??
    null;
  const repositoryNameSuggestion =
    selectedRepository?.slug
      .split("/")
      .pop()
      ?.toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/^-+|-+$/g, "") ?? "";
  const serviceName = serviceNameDraft ?? repositoryNameSuggestion;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectId || !selectedRepository || !serviceName.trim()) return;
    if (!reviewing) {
      setReviewing(true);
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    const specification: DeploymentSpecification = {
      service_name: serviceName.trim(),
      dockerfile: dockerfile.trim(),
      build_context: buildContext.trim(),
      port: Number(port),
      health_check: { path: healthPath.trim(), timeout_seconds: 5 },
      resources: { cpu_millis: Number(cpu), memory_bytes: Number(memory) * 1024 * 1024 },
      dependencies: postgresVersion ? [{ kind: "postgres", version: postgresVersion }] : [],
      environment: [],
      preview_enabled: Number(previewLifetime) > 0,
      preview_lifetime_hours: Number(previewLifetime) > 0 ? Number(previewLifetime) : null,
      target_id: null,
    };
    try {
      const created = await createProjectService(projectId, selectedRepository.id, specification);
      onCreated(created);
      setServiceNameDraft(null);
      setReviewing(false);
      setNotice("Service configuration saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save service configuration");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid min-w-0 w-[min(1360px,calc(100%_-_80px))] grid-cols-[250px_minmax(0,1fr)_244px] items-start gap-8 max-[1050px]:grid-cols-[220px_minmax(0,1fr)] max-[1050px]:[&>aside]:col-start-2 max-[680px]:w-[calc(100%_-_32px)] max-[680px]:grid-cols-1 max-[680px]:gap-4">
      <nav
        className="min-h-[760px] rounded-lg border border-ownlayer-border bg-ownlayer-surface-subtle p-4 max-[680px]:min-h-0"
        aria-label="Project setup steps"
      >
        <p className="mb-6 text-[11px] font-semibold tracking-[.08em] text-ownlayer-brand">STEP 2 OF 5</p>
        <ol className="m-0 grid min-w-0 list-none gap-2 p-0 max-[680px]:grid-cols-2">
          <li className="py-2 text-[13px] text-ownlayer-muted">
            <Link className="hover:text-ownlayer-text" href={`/dashboard/projects/${projectId}/integrations`}>
              ✓ &nbsp; Source code
            </Link>
          </li>
          <li className="py-2 text-[13px] text-ownlayer-brand" aria-current="step">
            02 &nbsp; Services
          </li>
          <li className="py-2 text-[13px] text-ownlayer-muted">
            <Link className="hover:text-ownlayer-text" href={`/dashboard/projects/${projectId}/hosting`}>
              03 &nbsp; Infrastructure
            </Link>
          </li>
          <li className="py-2 text-[13px] text-ownlayer-muted">
            <Link className="hover:text-ownlayer-text" href={`/dashboard/projects/${projectId}/hosting`}>
              04 &nbsp; Review configuration
            </Link>
          </li>
          <li className="py-2 text-[13px] text-ownlayer-muted">
            <Link className="hover:text-ownlayer-text" href={`/dashboard/projects/${projectId}/delivery`}>
              05 &nbsp; Launch
            </Link>
          </li>
        </ol>
      </nav>
      <section
        className="grid min-w-0 content-start gap-5 border-0 bg-transparent p-0"
        id="service-configuration"
        aria-label="Configure runtime"
      >
        <header>
          <h1 className="mb-[7px] text-4xl font-semibold leading-[44px] tracking-[-.045em] max-[680px]:text-[29px] max-[680px]:leading-[35px]">
            Configure your service
          </h1>
          <p className="m-0 text-sm leading-[22px] text-ownlayer-muted">
            Set the Docker build and application runtime. Values are managed by your project.
          </p>
        </header>
        {error && (
          <p className={alertClassName("error")} role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className={alertClassName("success")} role="status">
            {notice}
          </p>
        )}
        {!repositories.length ? (
          <p className={noticeClassName()}>Connect a repository before creating a service.</p>
        ) : !eligibleRepositories.length ? (
          <p className={noticeClassName()}>
            A project administrator or repository editor can configure a service.
          </p>
        ) : (
          <form className="grid min-w-0 gap-[14px]" onSubmit={submit}>
            <div className="grid min-w-0 max-w-[790px] grid-cols-2 gap-4 max-[680px]:grid-cols-1">
              <label className="grid min-w-0 gap-1.5 text-xs font-medium">
                Dockerfile
                <input
                  className="min-h-[40px] w-full rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-ownlayer-text"
                  required
                  maxLength={255}
                  value={dockerfile}
                  onChange={(event) => setDockerfile(event.target.value)}
                />
              </label>
              <label className="grid min-w-0 gap-1.5 text-xs font-medium">
                Build context
                <input
                  className="min-h-[40px] w-full rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-ownlayer-text"
                  required
                  maxLength={255}
                  value={buildContext}
                  onChange={(event) => setBuildContext(event.target.value)}
                />
              </label>
              <label className="grid min-w-0 gap-1.5 text-xs font-medium">
                Application port
                <input
                  className="min-h-[40px] w-full rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-ownlayer-text"
                  required
                  type="number"
                  min={1}
                  max={65535}
                  value={port}
                  onChange={(event) => setPort(event.target.value)}
                />
              </label>
              <label className="grid min-w-0 gap-1.5 text-xs font-medium">
                Health endpoint
                <input
                  className="min-h-[40px] w-full rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-ownlayer-text"
                  required
                  maxLength={1024}
                  value={healthPath}
                  onChange={(event) => setHealthPath(event.target.value)}
                />
              </label>
            </div>
            <details className="border-t border-ownlayer-border pt-3">
              <summary className="cursor-pointer text-xs text-ownlayer-muted">
                Service and deployment options
              </summary>
              <div className="mt-[14px] grid min-w-0 grid-cols-3 gap-[14px] max-[680px]:grid-cols-1">
                <label className="grid min-w-0 gap-1.5 text-xs font-medium">
                  Connected repository
                  <select
                    className="min-h-[40px] w-full rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-ownlayer-text"
                    required
                    value={selectedRepository?.id ?? ""}
                    onChange={(event) => setRepositoryId(event.target.value)}
                  >
                    {eligibleRepositories.map((repository) => (
                      <option key={repository.id} value={repository.id}>
                        {repository.slug}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid min-w-0 gap-1.5 text-xs font-medium">
                  Service name
                  <input
                    className="min-h-[40px] w-full rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-ownlayer-text"
                    required
                    pattern="[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?"
                    maxLength={63}
                    value={serviceName}
                    onChange={(event) => setServiceNameDraft(event.target.value)}
                    placeholder="web"
                  />
                </label>
                <label className="grid min-w-0 gap-1.5 text-xs font-medium">
                  CPU request
                  <select
                    className="min-h-[40px] w-full rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-ownlayer-text"
                    value={cpu}
                    onChange={(event) => setCpu(event.target.value)}
                  >
                    {cpuOptions.map((value) => (
                      <option key={value} value={value}>
                        {value / 1000} vCPU
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid min-w-0 gap-1.5 text-xs font-medium">
                  Memory request
                  <select
                    className="min-h-[40px] w-full rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-ownlayer-text"
                    value={memory}
                    onChange={(event) => setMemory(event.target.value)}
                  >
                    {memoryOptions.map((value) => (
                      <option key={value} value={value}>
                        {value >= 1024 ? `${value / 1024} GB` : `${value} MB`}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid min-w-0 gap-1.5 text-xs font-medium">
                  PostgreSQL dependency
                  <select
                    className="min-h-[40px] w-full rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-ownlayer-text"
                    value={postgresVersion}
                    onChange={(event) => setPostgresVersion(event.target.value)}
                  >
                    <option value="">None</option>
                    <option value="16">PostgreSQL 16</option>
                    <option value="17">PostgreSQL 17</option>
                  </select>
                </label>
                <label className="grid min-w-0 gap-1.5 text-xs font-medium">
                  Pull request previews
                  <select
                    className="min-h-[40px] w-full rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-ownlayer-text"
                    value={previewLifetime}
                    onChange={(event) => setPreviewLifetime(event.target.value)}
                  >
                    <option value="0">Disabled</option>
                    <option value="1">1 hour</option>
                    <option value="24">24 hours</option>
                    <option value="72">3 days</option>
                    <option value="168">7 days</option>
                    <option value="720">30 days</option>
                  </select>
                </label>
              </div>
              <p className="mt-3 text-xs text-ownlayer-muted">
                Runtime values and secret references cannot be managed here yet.
              </p>
            </details>
            {reviewing && (
              <div
                className="grid min-w-0 gap-[5px] rounded-md border border-ownlayer-border bg-ownlayer-surface-subtle px-3 py-[10px] text-xs"
                role="status"
              >
                <strong className="font-semibold">Review service settings</strong>
                <span className="break-words text-ownlayer-muted">
                  {serviceName} · {selectedRepository?.slug} · {dockerfile} · port {port} · {healthPath}
                </span>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {reviewing && (
                <button
                  className={buttonClassName("secondary")}
                  type="button"
                  disabled={busy}
                  onClick={() => setReviewing(false)}
                >
                  Back to editing
                </button>
              )}
              <button
                className={buttonClassName("primary")}
                disabled={busy || !repositoryId || !serviceName.trim()}
              >
                {busy ? "Saving…" : reviewing ? "Save service configuration" : "Review service settings"}
              </button>
            </div>
          </form>
        )}
      </section>
      <aside className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none m-0 grid min-h-[310px] content-start gap-3 p-5 max-[1050px]:col-start-2 max-[680px]:col-start-1">
        <strong className="text-[17px]">{projectName}</strong>
        <p className="m-0 text-[13px] text-ownlayer-muted">Customer-owned / {organizationName}</p>
        <p className="m-0 text-[13px] text-ownlayer-muted">Runtime configuration</p>
        <p className="m-0 text-[13px] text-ownlayer-muted">GitHub Actions</p>
      </aside>
    </div>
  );
}
