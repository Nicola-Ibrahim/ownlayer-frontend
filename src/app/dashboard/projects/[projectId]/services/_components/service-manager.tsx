"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createProjectService, listProjectServices } from "@/lib/api/services";
import type { DeploymentSpecification, ProjectService } from "@/lib/api/services";
import { listRepositories } from "@/lib/api/repositories";
import { getProjectOnboarding, getSourcePreparation } from "@/lib/api/repositories";
import type { SourcePreparation } from "@/lib/api/repositories";
import type { ProjectRepository } from "@/lib/api/contracts";
import { useWorkspace } from "@/providers/workspace-provider";
import { StatusBadge } from "@/components/ui/status-badge";

const cpuOptions = [250, 500, 1000, 2000];
const memoryOptions = [256, 512, 1024, 2048];

export function ServiceManager({ screen = "overview" }: { screen?: "overview" | "configure" }) {
  const { project, principal, organizations } = useWorkspace();
  const projectId = project?.project_id ?? "";
  const [services, setServices] = useState<ProjectService[]>([]);
  const [repositories, setRepositories] = useState<ProjectRepository[]>([]);
  const [sourcePreparation, setSourcePreparation] = useState<SourcePreparation | null>(null);
  const [repositoryId, setRepositoryId] = useState("");
  const [serviceName, setServiceName] = useState("");
  const [dockerfile, setDockerfile] = useState("Dockerfile");
  const [buildContext, setBuildContext] = useState(".");
  const [port, setPort] = useState("8000");
  const [healthPath, setHealthPath] = useState("/health");
  const [cpu, setCpu] = useState("500");
  const [memory, setMemory] = useState("512");
  const [postgresVersion, setPostgresVersion] = useState("");
  const [previewLifetime, setPreviewLifetime] = useState("0");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!projectId) return;
      setLoading(true);
      setError("");
      const [serviceResult, repositoryResult] = await Promise.allSettled([
        listProjectServices(projectId, signal),
        listRepositories(projectId, signal),
      ]);
      if (signal?.aborted) return;
      if (serviceResult.status === "fulfilled") setServices(serviceResult.value);
      else
        setError(
          serviceResult.reason instanceof Error ? serviceResult.reason.message : "Unable to load services",
        );
      if (repositoryResult.status === "fulfilled") {
        const connected = repositoryResult.value.filter((repository) => repository.connected);
        setRepositories(connected);
        setRepositoryId((current) => current || connected[0]?.id || "");
        setServiceName((current) => {
          if (current || !connected[0]) return current;
          return (
            connected[0].slug
              .split("/")
              .pop()
              ?.toLowerCase()
              .replace(/[^a-z0-9-]/g, "-")
              .replace(/^-+|-+$/g, "") ?? ""
          );
        });
      } else if (serviceResult.status === "fulfilled") {
        setError(
          repositoryResult.reason instanceof Error
            ? repositoryResult.reason.message
            : "Unable to load repositories",
        );
      }
      setLoading(false);
    },
    [projectId],
  );

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    if (screen !== "overview" || !projectId) return;
    const controller = new AbortController();
    void getProjectOnboarding(projectId, controller.signal)
      .then((onboarding) =>
        onboarding.source_preparation_id
          ? getSourcePreparation(projectId, onboarding.source_preparation_id, controller.signal)
          : null,
      )
      .then((preparation) => {
        if (!controller.signal.aborted) setSourcePreparation(preparation);
      })
      .catch(() => {
        if (!controller.signal.aborted) setSourcePreparation(null);
      });
    return () => controller.abort();
  }, [projectId, screen]);

  const selectedRepository = repositories.find((repository) => repository.id === repositoryId);
  const configuredService = services[0];
  const configurationRoute = `/dashboard/projects/${projectId}/services/configure`;
  const displayServiceName = (name: string) => {
    const projectSlug = project?.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    return projectSlug && name === projectSlug ? project?.name : name;
  };
  const canConfigure = useMemo(() => {
    const isAdmin = principal?.memberships.some(
      (membership) => membership.project_id === projectId && membership.role === "admin",
    );
    return isAdmin || selectedRepository?.capabilities?.role === "editor";
  }, [principal?.memberships, projectId, selectedRepository]);

  async function createService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectId || !repositoryId || !canConfigure) return;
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
      const created = await createProjectService(projectId, repositoryId, specification);
      setServices((current) => [
        ...current.filter((item) => item.service_id !== created.service_id),
        created,
      ]);
      setServiceName("");
      setReviewing(false);
      setNotice("Service configuration saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save service configuration");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={screen === "configure" ? "min-h-screen pb-12" : "content-wrap grid content-start gap-5"}>
      {screen === "configure" && (
        <header className="grid min-h-[76px] grid-cols-[220px_minmax(0,1fr)_auto] items-center gap-6 border-b border-ownlayer-border bg-ownlayer-surface-subtle px-6 text-[13px] text-ownlayer-muted max-[680px]:min-h-16 max-[680px]:grid-cols-[1fr_auto] max-[680px]:gap-2 max-[680px]:px-4 max-[680px]:py-2">
          <Link
            className="text-[26px] font-semibold tracking-[-.045em] text-ownlayer-brand"
            href="/dashboard/projects"
            aria-label="Ownlayer home"
          >
            ownlayer
          </Link>
          <span className="max-[680px]:col-span-full max-[680px]:row-start-2">
            {project?.name ?? "Project"} / Demo onboarding
          </span>
          <Link
            className="secondary-button min-h-9 min-w-[148px] max-[680px]:col-start-2"
            href={`/dashboard/projects/${projectId}`}
          >
            Save and exit
          </Link>
        </header>
      )}
      {screen === "overview" && (
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1 className="mb-[18px] text-[29px] font-semibold leading-[35px] tracking-[-.045em] max-[740px]:text-[26px]">
              Services
            </h1>
            <p className="text-[14px] leading-[22px]">
              Manage independently deployable components of {project?.name ?? "this project"}.
            </p>
          </div>
        </header>
      )}
      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="alert success" role="status">
          {notice}
        </p>
      )}
      {screen === "overview" && (
        <section
          className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,340px),340px))] items-start gap-4 max-[680px]:grid-cols-1"
          aria-label="Service overview"
        >
          {loading ? (
            <article
              className="flex min-h-[142px] min-w-0 flex-col items-start gap-1.5 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4 text-[13px] text-ownlayer-muted"
              role="status"
            >
              Loading services…
            </article>
          ) : services.length ? (
            services.map((service) => {
              const source = repositories.find((item) => item.id === service.source_repository_id);
              const inspection =
                sourcePreparation?.repository_id === service.source_repository_id
                  ? sourcePreparation.inspection
                  : null;
              const framework = inspection?.detected_frameworks[0] ?? inspection?.application_type;
              const activeEnvironments = service.active_releases
                .map(
                  (release) => project?.environments.find((item) => item.id === release.environment_id)?.name,
                )
                .filter(Boolean);
              return (
                <article
                  className="flex min-h-[142px] min-w-0 flex-col items-start gap-1.5 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4"
                  key={service.service_id}
                >
                  <h2 className="m-0 max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[17px] font-semibold">
                    {displayServiceName(service.specification.service_name)}
                  </h2>
                  <p className="m-0 text-[13px] text-ownlayer-muted">
                    {framework
                      ? `${framework} · port ${service.specification.port}`
                      : `Port ${service.specification.port} · ${source?.slug ?? "Connected repository"}`}
                  </p>
                  <small className="text-xs text-ownlayer-muted">
                    {service.specification.dockerfile} · {source?.default_branch ?? "default branch"} ·{" "}
                    {service.specification.health_check.path}
                  </small>
                  <StatusBadge
                    className="mt-auto h-8 w-[182px] gap-2 px-2 py-0 text-xs"
                    indicator={false}
                    variant="resource"
                    status={activeEnvironments.length ? "ready" : "neutral"}
                  >
                    {activeEnvironments.length ? "✓ Active" : "Configured"}
                  </StatusBadge>
                </article>
              );
            })
          ) : null}
          {!loading && services.length === 0 && (
            <article className="flex min-h-[142px] min-w-0 flex-col items-start gap-1.5 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4">
              <h2 className="m-0 max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[17px] font-semibold text-ownlayer-muted">
                No services yet
              </h2>
              <p className="m-0 text-[13px] text-ownlayer-muted">
                {repositories.length
                  ? "Configure a deployable service from a connected repository."
                  : "Connect a repository before adding a deployable service."}
              </p>
              <Link
                className="mt-auto text-xs text-ownlayer-brand"
                href={
                  repositories.length ? configurationRoute : `/dashboard/projects/${projectId}/integrations`
                }
              >
                {repositories.length ? "Configure service" : "Connect source code"}
              </Link>
            </article>
          )}
          {repositories.length ? (
            <article className="flex min-h-[142px] min-w-0 flex-col items-start gap-1.5 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4">
              <h2 className="m-0 max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[17px] font-semibold">
                {repositories[0].slug}
              </h2>
              <p className="m-0 text-[13px] text-ownlayer-muted">Connected GitHub repository</p>
              <small className="text-xs text-ownlayer-muted">
                {repositories[0].default_branch} ·{" "}
                {services.some((service) => service.source_repository_id === repositories[0].id)
                  ? "Dockerfile configured"
                  : "Default branch"}
              </small>
              <StatusBadge
                className="mt-auto h-8 w-[182px] gap-2 px-2 py-0 text-xs"
                indicator={false}
                variant="resource"
                status="ready"
              >
                ✓ Connected
              </StatusBadge>
            </article>
          ) : null}
        </section>
      )}
      {screen === "overview" && configuredService && (
        <section
          className="panel m-0 grid min-h-[250px] content-start gap-4 rounded-lg p-5"
          aria-labelledby="service-runtime-heading"
        >
          <header>
            <div>
              <h2 id="service-runtime-heading" className="mb-1.5 text-[17px] font-semibold leading-[22px]">
                {displayServiceName(configuredService.specification.service_name)} / Runtime configuration
              </h2>
              <p className="m-0 text-sm leading-[22px] text-ownlayer-muted">
                {sourcePreparation?.repository_id === configuredService.source_repository_id &&
                sourcePreparation.inspection
                  ? `${sourcePreparation.inspection.detected_frameworks[0] ?? sourcePreparation.inspection.application_type} · ${sourcePreparation.inspection.deployment_configuration_paths.some((path) => /compose/i.test(path)) ? "Docker Compose" : configuredService.specification.dockerfile} · Revision ${configuredService.configuration_revision}`
                  : `${repositories.find((item) => item.id === configuredService.source_repository_id)?.slug ?? "Connected repository"} · supported build and runtime settings`}
              </p>
            </div>
          </header>
          <div className="grid max-w-[960px] grid-cols-3 gap-[14px] max-[680px]:grid-cols-1">
            <div className="grid min-w-0 gap-1.5 text-xs font-medium">
              <span>Dockerfile</span>
              <output className="block min-h-10 overflow-hidden text-ellipsis rounded-md border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-sm leading-[22px] text-ownlayer-text">
                {configuredService.specification.dockerfile}
              </output>
              <small className="text-xs leading-[18px] text-ownlayer-muted">
                {configuredService.specification.service_name}
              </small>
            </div>
            <div className="grid min-w-0 gap-1.5 text-xs font-medium">
              <span>Container port</span>
              <output className="block min-h-10 overflow-hidden text-ellipsis rounded-md border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-sm leading-[22px] text-ownlayer-text">
                {configuredService.specification.port}
              </output>
              <small className="text-xs leading-[18px] text-ownlayer-muted">
                {configuredService.specification.service_name}
              </small>
            </div>
            <div className="grid min-w-0 gap-1.5 text-xs font-medium">
              <span>Health endpoint</span>
              <output className="block min-h-10 overflow-hidden text-ellipsis rounded-md border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-sm leading-[22px] text-ownlayer-text">
                {configuredService.specification.health_check.path}
              </output>
              <small className="text-xs leading-[18px] text-ownlayer-muted">
                {configuredService.specification.service_name}
              </small>
            </div>
          </div>
          <Link className="primary-button min-h-11 w-[224px] max-[680px]:w-full" href={configurationRoute}>
            Review service settings
          </Link>
        </section>
      )}
      {screen === "configure" && configuredService ? (
        <div className="mx-auto grid w-[min(1360px,calc(100%_-_80px))] grid-cols-[250px_minmax(0,1fr)_244px] items-start gap-8 max-[1050px]:grid-cols-[220px_minmax(0,1fr)] max-[1050px]:[&>aside]:col-start-2 max-[680px]:w-[calc(100%_-_32px)] max-[680px]:grid-cols-1 max-[680px]:gap-4">
          <nav
            className="min-h-[760px] rounded-lg border border-ownlayer-border bg-ownlayer-surface-subtle p-4 max-[680px]:min-h-0"
            aria-label="Project setup steps"
          >
            <p className="mb-6 text-[11px] font-semibold tracking-[.08em] text-ownlayer-brand">STEP 2 OF 5</p>
            <ol className="m-0 grid list-none gap-2 p-0 max-[680px]:grid-cols-2">
              <li className="py-2 text-[13px] text-ownlayer-muted">
                <Link
                  className="hover:text-ownlayer-text"
                  href={`/dashboard/projects/${projectId}/integrations`}
                >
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
            className="grid content-start gap-5 border-0 bg-transparent p-0"
            aria-label="Saved service configuration"
          >
            <header>
              <h1 className="mb-[7px] text-4xl font-semibold leading-[44px] tracking-[-.045em] max-[680px]:text-[29px] max-[680px]:leading-[35px]">
                Configure your service
              </h1>
              <p className="m-0 text-sm leading-[22px] text-ownlayer-muted">
                Set the Docker build and application runtime. Values are managed by your project.
              </p>
            </header>
            <div className="grid grid-cols-2 gap-[14px] max-[680px]:grid-cols-1">
              <div className="grid min-w-0 gap-1.5 text-xs font-medium">
                <span>Dockerfile</span>
                <output className="block min-h-10 overflow-hidden text-ellipsis rounded-md border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-[13px] text-ownlayer-text">
                  {configuredService.specification.dockerfile}
                </output>
              </div>
              <div className="grid min-w-0 gap-1.5 text-xs font-medium">
                <span>Build context</span>
                <output className="block min-h-10 overflow-hidden text-ellipsis rounded-md border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-[13px] text-ownlayer-text">
                  {configuredService.specification.build_context}
                </output>
              </div>
              <div className="grid min-w-0 gap-1.5 text-xs font-medium">
                <span>Application port</span>
                <output className="block min-h-10 overflow-hidden text-ellipsis rounded-md border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-[13px] text-ownlayer-text">
                  {configuredService.specification.port}
                </output>
              </div>
              <div className="grid min-w-0 gap-1.5 text-xs font-medium">
                <span>Health endpoint</span>
                <output className="block min-h-10 overflow-hidden text-ellipsis rounded-md border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-[13px] text-ownlayer-text">
                  {configuredService.specification.health_check.path}
                </output>
              </div>
            </div>
            {configuredService.specification.dependencies.map((dependency) => (
              <article
                className="grid gap-3 rounded-lg border border-ownlayer-border bg-ownlayer-surface px-5 py-5"
                key={`${dependency.kind}-${dependency.version}`}
              >
                <strong className="text-[15px] font-semibold">
                  {dependency.kind === "postgres" ? `PostgreSQL ${dependency.version}` : dependency.kind}
                </strong>
                <p className="m-0 text-[13px] text-ownlayer-muted">
                  Private network · Persistent storage · Separate environment credentials
                </p>
              </article>
            ))}
            <article className="grid gap-3 rounded-lg border border-ownlayer-border bg-ownlayer-surface px-5 py-5">
              <strong className="text-[15px] font-semibold">GitHub Actions</strong>
              <p className="m-0 text-[13px] text-ownlayer-muted">
                Build once, deploy development, approve production promotion.
              </p>
            </article>
            <div className="mt-1 flex flex-wrap gap-3">
              <Link className="secondary-button" href={`/dashboard/projects/${projectId}/services`}>
                Back
              </Link>
              <Link className="primary-button" href={`/dashboard/projects/${projectId}/hosting`}>
                Connect infrastructure
              </Link>
            </div>
          </section>
          <aside className="panel m-0 grid min-h-[310px] content-start gap-3 p-5 max-[1050px]:col-start-2 max-[680px]:col-start-1">
            <strong className="text-[17px]">{project?.name ?? "Project"}</strong>
            <p className="m-0 text-[13px] text-ownlayer-muted">
              Customer-owned /{" "}
              {organizations.find((item) => item.organization_id === project?.organization_id)?.name ??
                "Workspace"}
            </p>
            <p className="m-0 text-[13px] text-ownlayer-muted">
              {configuredService.specification.dependencies
                .map((dependency) => `${dependency.kind} ${dependency.version}`)
                .join(" · ") || "Runtime configuration"}
            </p>
            <p className="m-0 text-[13px] text-ownlayer-muted">GitHub Actions</p>
          </aside>
        </div>
      ) : screen === "configure" && canConfigure ? (
        <div className="mx-auto grid w-[min(1360px,calc(100%_-_80px))] grid-cols-[250px_minmax(0,1fr)_244px] items-start gap-8 max-[1050px]:grid-cols-[220px_minmax(0,1fr)] max-[1050px]:[&>aside]:col-start-2 max-[680px]:w-[calc(100%_-_32px)] max-[680px]:grid-cols-1 max-[680px]:gap-4">
          <nav
            className="min-h-[760px] rounded-lg border border-ownlayer-border bg-ownlayer-surface-subtle p-4 max-[680px]:min-h-0"
            aria-label="Project setup steps"
          >
            <p className="mb-6 text-[11px] font-semibold tracking-[.08em] text-ownlayer-brand">STEP 2 OF 5</p>
            <ol className="m-0 grid list-none gap-2 p-0 max-[680px]:grid-cols-2">
              <li className="py-2 text-[13px] text-ownlayer-muted">
                <Link
                  className="hover:text-ownlayer-text"
                  href={`/dashboard/projects/${projectId}/integrations`}
                >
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
            className="grid content-start gap-5 border-0 bg-transparent p-0"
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
            {!repositories.length ? (
              <p className="notice">Connect a repository before creating a service.</p>
            ) : (
              <form className="grid gap-[14px]" onSubmit={createService}>
                <div className="grid max-w-[790px] grid-cols-2 gap-4 max-[680px]:grid-cols-1">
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
                  <div className="mt-[14px] grid grid-cols-3 gap-[14px] max-[680px]:grid-cols-1">
                    <label className="grid min-w-0 gap-1.5 text-xs font-medium">
                      Connected repository
                      <select
                        className="min-h-[40px] w-full rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface px-3 py-2 text-ownlayer-text"
                        required
                        value={repositoryId}
                        onChange={(event) => setRepositoryId(event.target.value)}
                      >
                        {repositories.map((repository) => (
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
                        onChange={(event) => setServiceName(event.target.value)}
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
                    className="grid gap-[5px] rounded-md border border-ownlayer-border bg-ownlayer-surface-subtle px-3 py-[10px] text-xs"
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
                      className="secondary-button"
                      type="button"
                      disabled={busy}
                      onClick={() => setReviewing(false)}
                    >
                      Back to editing
                    </button>
                  )}
                  <button className="primary-button" disabled={busy || !repositoryId || !serviceName.trim()}>
                    {busy ? "Saving…" : reviewing ? "Save service configuration" : "Review service settings"}
                  </button>
                </div>
              </form>
            )}
          </section>
          <aside className="panel m-0 grid min-h-[310px] content-start gap-3 p-5 max-[1050px]:col-start-2 max-[680px]:col-start-1">
            <strong className="text-[17px]">{project?.name ?? "Project"}</strong>
            <p className="m-0 text-[13px] text-ownlayer-muted">
              Customer-owned /{" "}
              {organizations.find((item) => item.organization_id === project?.organization_id)?.name ??
                "Workspace"}
            </p>
            <p className="m-0 text-[13px] text-ownlayer-muted">Runtime configuration</p>
            <p className="m-0 text-[13px] text-ownlayer-muted">GitHub Actions</p>
          </aside>
        </div>
      ) : screen === "configure" ? (
        <p className="notice">
          Service changes require project administrator access or explicit repository editor capabilities.
        </p>
      ) : null}
    </div>
  );
}
