"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { isStaleRequest } from "@/lib/api/client";
import {
  cancelBuild,
  getBuild,
  getBuildLogs,
  getManagedDeploymentLogs,
  listBuilds,
  listManagedDeployments,
  promoteDeployment,
  requestBuild,
  requestPersistentDeployment,
  resolveSourceRevision,
  retryBuild,
  streamBuildEvents,
  streamManagedDeploymentEvents,
} from "@/lib/api/delivery";
import type { Build, BuildLogs, ManagedDeployment, ManagedDeploymentLogs } from "@/lib/api/contracts";
import type { ProjectRepository } from "@/lib/api/contracts";
import { listProjectServices } from "@/lib/api/services";
import type { ProjectService } from "@/lib/api/services";
import { getProjectOnboarding } from "@/lib/api/repositories";
import { useWorkspace } from "@/providers/workspace-provider";
import { isSampleWorkspaceEnabled } from "@/lib/api/sample-workspace";

const activeBuildStatuses = new Set(["queued", "running"]);
const activeDeploymentStatuses = new Set(["requested", "deploying", "verifying"]);
const terminal = (status: string) => !activeBuildStatuses.has(status);
const deploymentTerminal = (status: string) => !activeDeploymentStatuses.has(status);
const wait = (signal: AbortSignal, delay: number) =>
  new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, delay);
    signal.addEventListener(
      "abort",
      () => {
        window.clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });

export function ManagedDelivery({
  repository,
  isProjectAdmin,
}: {
  repository: ProjectRepository;
  isProjectAdmin: boolean;
}) {
  const { project } = useWorkspace();
  const sampleMode = isSampleWorkspaceEnabled();
  const projectId = project?.project_id ?? "";
  const repositoryId = repository.id;
  const [services, setServices] = useState<ProjectService[]>([]);
  const [builds, setBuilds] = useState<Build[]>([]);
  const [managedDeployments, setManagedDeployments] = useState<ManagedDeployment[]>([]);
  const [onboardingStage, setOnboardingStage] = useState("draft");
  const [serviceId, setServiceId] = useState("");
  const [sourceRef, setSourceRef] = useState("");
  const [architecture, setArchitecture] = useState<"linux_amd64" | "linux_arm64">("linux_amd64");
  const [environmentId, setEnvironmentId] = useState("");
  const [buildLogs, setBuildLogs] = useState<BuildLogs | null>(null);
  const [deploymentLogs, setDeploymentLogs] = useState<ManagedDeploymentLogs | null>(null);
  const [summaryLogs, setSummaryLogs] = useState<{ deploymentId: string; content: string } | null>(null);
  const [selectedDeploymentId, setSelectedDeploymentId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const streamControllers = useRef(new Map<string, AbortController>());
  const controlsRef = useRef<HTMLDetailsElement>(null);
  const currentUserRole = repository.capabilities?.role;
  const selectedService = services.find((item) => item.service_id === serviceId);
  const canMutate = isProjectAdmin || currentUserRole === "editor";
  const environments =
    project?.environments.filter(
      (item) => item.lifetime === "persistent" && ["development", "production"].includes(item.name),
    ) ?? [];
  const selectedEnvironment = environments.find((item) => item.id === environmentId);
  const repositoryServices = services.filter((item) => item.source_repository_id === repositoryId);
  const activeBuildIds = builds
    .filter((item) => activeBuildStatuses.has(item.status))
    .map((item) => item.id)
    .join(",");
  const activeDeploymentIds = managedDeployments
    .filter((item) => activeDeploymentStatuses.has(item.status))
    .map((item) => item.id)
    .join(",");
  const successfulBuilds = builds.filter(
    (item) => item.status === "succeeded" && item.service_id === serviceId,
  );
  const selectedBuild = successfulBuilds[0];
  const latestDeployment = [...managedDeployments].sort(
    (left, right) => Date.parse(right.created_at) - Date.parse(left.created_at),
  )[0];
  const releaseDeployment =
    [...managedDeployments]
      .sort((left, right) => Date.parse(right.created_at) - Date.parse(left.created_at))
      .find((item) => item.status === "ready") ?? latestDeployment;
  const outputDeployment = releaseDeployment;
  const outputDeploymentId = outputDeployment?.id ?? "";
  const outputDeploymentGeneration = outputDeployment?.generation ?? 0;
  const releaseBuild = builds.find((item) => item.id === releaseDeployment?.build_id) ?? builds[0];
  const recentOperations = [
    ...managedDeployments
      .filter((item) => item.id !== releaseDeployment?.id)
      .map((item) => ({
        id: item.id,
        label:
          sampleMode && item.status === "requested"
            ? "Approval required"
            : sampleMode && item.status === "deploying"
              ? "Running"
              : item.status,
        status: item.status,
      })),
    ...builds
      .filter((item) => item.status === "queued" || item.status === "running")
      .map((item) => ({
        id: item.id,
        label: item.status === "queued" ? "Queued" : "Running",
        status: item.status,
      })),
  ].slice(0, 2);
  const productionPromotion =
    managedDeployments.find((item) => {
      const environment = project?.environments.find((candidate) => candidate.id === item.environment_id);
      return environment?.name === "development" && item.status === "ready";
    }) ?? null;
  const canDeploy =
    canMutate &&
    onboardingStage === "delivery_configured" &&
    !!selectedService &&
    !!selectedEnvironment?.customer_server_id &&
    !!selectedBuild;

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      if (!projectId || !repositoryId) return;
      setLoading(true);
      const results = await Promise.allSettled([
        listProjectServices(projectId, signal),
        listBuilds(projectId, repositoryId, signal),
        listManagedDeployments(projectId, repositoryId, signal),
        getProjectOnboarding(projectId, signal),
      ]);
      if (signal?.aborted) return;
      const [serviceResult, buildResult, deploymentResult, onboardingResult] = results;
      if (serviceResult.status === "fulfilled") {
        setServices(serviceResult.value);
        const matching = serviceResult.value.filter((item) => item.source_repository_id === repositoryId);
        setServiceId((current) =>
          matching.some((item) => item.service_id === current) ? current : (matching[0]?.service_id ?? ""),
        );
      }
      if (buildResult.status === "fulfilled") {
        setBuilds(buildResult.value);
      }
      if (deploymentResult.status === "fulfilled") setManagedDeployments(deploymentResult.value);
      if (onboardingResult.status === "fulfilled") setOnboardingStage(onboardingResult.value.stage);
      const failure = [serviceResult, buildResult, deploymentResult, onboardingResult].find(
        (item) => item.status === "rejected",
      );
      setError(
        failure?.status === "rejected" && !isStaleRequest(failure.reason)
          ? failure.reason instanceof Error
            ? failure.reason.message
            : "Managed delivery data is unavailable"
          : "",
      );
      setLoading(false);
    },
    [projectId, repositoryId],
  );

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void refresh(controller.signal);
    });
    return () => controller.abort();
  }, [refresh]);

  useEffect(() => {
    if (!outputDeploymentId) return;
    const controller = new AbortController();
    void getManagedDeploymentLogs(projectId, repositoryId, outputDeploymentId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted)
          setSummaryLogs({ deploymentId: outputDeploymentId, content: result.content });
      })
      .catch(() => {
        if (!controller.signal.aborted) setSummaryLogs({ deploymentId: outputDeploymentId, content: "" });
      });
    return () => controller.abort();
  }, [outputDeploymentGeneration, outputDeploymentId, projectId, repositoryId]);

  useEffect(() => {
    if (sampleMode) return;
    const controllers = streamControllers.current;
    const activeBuilds = activeBuildIds ? activeBuildIds.split(",").map((id) => ({ id })) : [];
    for (const [key, controller] of controllers) {
      if (key.startsWith("build:") && !activeBuilds.some((item) => `build:${item.id}` === key)) {
        controller.abort();
        controllers.delete(key);
      }
    }
    for (const build of activeBuilds) {
      const key = `build:${build.id}`;
      if (controllers.has(key)) continue;
      const controller = new AbortController();
      controllers.set(key, controller);
      void (async () => {
        let lastEventId: string | undefined;
        let failures = 0;
        while (!controller.signal.aborted && failures < 3) {
          try {
            await streamBuildEvents(
              projectId,
              repositoryId,
              build.id,
              controller.signal,
              (event) => {
                if (event.id) lastEventId = event.id;
                if (event.type !== "build.snapshot" && event.type !== "build.terminal") return;
                try {
                  const snapshot = JSON.parse(event.data) as Build;
                  if (snapshot.id === build.id)
                    setBuilds((current) => current.map((item) => (item.id === build.id ? snapshot : item)));
                } catch {
                  /* Refresh reconciles incomplete event payloads. */
                }
              },
              lastEventId,
            );
            if (controller.signal.aborted) return;
            const latest = await getBuild(projectId, repositoryId, build.id, controller.signal);
            setBuilds((current) => current.map((item) => (item.id === build.id ? latest : item)));
            if (terminal(latest.status)) return;
          } catch (cause) {
            if (controller.signal.aborted || isStaleRequest(cause)) return;
            try {
              const latest = await getBuild(projectId, repositoryId, build.id, controller.signal);
              setBuilds((current) => current.map((item) => (item.id === build.id ? latest : item)));
              if (terminal(latest.status)) return;
            } catch {
              /* Reconnect and reconcile again with bounded backoff. */
            }
            failures += 1;
            if (failures < 3) await wait(controller.signal, Math.min(1000 * 2 ** failures, 8000));
          }
        }
      })().finally(() => {
        if (controllers.get(key) === controller) controllers.delete(key);
      });
    }
    return () => {
      for (const [key, controller] of [...controllers]) {
        if (key.startsWith("build:")) {
          controller.abort();
          controllers.delete(key);
        }
      }
    };
  }, [activeBuildIds, projectId, repositoryId, sampleMode]);

  useEffect(() => {
    if (sampleMode) return;
    const controllers = streamControllers.current;
    const activeDeployments = activeDeploymentIds ? activeDeploymentIds.split(",").map((id) => ({ id })) : [];
    for (const [key, controller] of controllers) {
      if (
        key.startsWith("deployment:") &&
        !activeDeployments.some((item) => `deployment:${item.id}` === key)
      ) {
        controller.abort();
        controllers.delete(key);
      }
    }
    for (const deployment of activeDeployments) {
      const key = `deployment:${deployment.id}`;
      if (controllers.has(key)) continue;
      const controller = new AbortController();
      controllers.set(key, controller);
      void (async () => {
        let lastEventId: string | undefined;
        let failures = 0;
        while (!controller.signal.aborted && failures < 3) {
          try {
            await streamManagedDeploymentEvents(
              projectId,
              repositoryId,
              deployment.id,
              controller.signal,
              (event) => {
                if (event.id) lastEventId = event.id;
                if (event.type !== "deployment.snapshot" && event.type !== "deployment.terminal") return;
                try {
                  const snapshot = JSON.parse(event.data) as ManagedDeployment;
                  if (snapshot.id === deployment.id)
                    setManagedDeployments((current) =>
                      current.map((item) => (item.id === deployment.id ? snapshot : item)),
                    );
                } catch {
                  /* Refresh reconciles incomplete event payloads. */
                }
              },
              lastEventId,
            );
            if (controller.signal.aborted) return;
            const latest = (await listManagedDeployments(projectId, repositoryId, controller.signal)).find(
              (item) => item.id === deployment.id,
            );
            if (latest) {
              setManagedDeployments((current) =>
                current.map((item) => (item.id === deployment.id ? latest : item)),
              );
              if (deploymentTerminal(latest.status)) return;
            }
          } catch (cause) {
            if (controller.signal.aborted || isStaleRequest(cause)) return;
            failures += 1;
            if (failures < 3) await wait(controller.signal, Math.min(1000 * 2 ** failures, 8000));
          }
        }
      })().finally(() => {
        if (controllers.get(key) === controller) controllers.delete(key);
      });
    }
    return () => {
      for (const [key, controller] of [...controllers]) {
        if (key.startsWith("deployment:")) {
          controller.abort();
          controllers.delete(key);
        }
      }
    };
  }, [activeDeploymentIds, projectId, repositoryId, sampleMode]);

  useEffect(() => {
    const controllers = streamControllers.current;
    return () => {
      for (const controller of controllers.values()) controller.abort();
    };
  }, []);

  async function createBuild(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canMutate || !selectedService || !sourceRef.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const revision = await resolveSourceRevision(projectId, repositoryId, sourceRef.trim());
      const accepted = await requestBuild(projectId, repositoryId, {
        service_id: selectedService.service_id,
        source_commit_sha: revision.commit_sha,
        dockerfile_path: selectedService.specification.dockerfile,
        build_context: selectedService.specification.build_context,
        architecture,
      });
      setNotice(`Build queued for ${accepted.source_commit_sha.slice(0, 12)}.`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not queue the build");
    } finally {
      setBusy(false);
    }
  }

  async function deploy(build: Build) {
    if (!canDeploy || !selectedService || !selectedEnvironment) return;
    const isProduction = selectedEnvironment.name === "production";
    const confirmed = window.confirm(
      isProduction
        ? `Request production delivery of ${build.source_commit_sha.slice(0, 12)}? GitHub environment protection and configured reviewers may pause the deployment for approval.`
        : `Request development delivery of ${build.source_commit_sha.slice(0, 12)}?`,
    );
    if (!confirmed) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const accepted = await requestPersistentDeployment(
        projectId,
        repositoryId,
        selectedService.service_id,
        build.id,
        selectedEnvironment.id,
      );
      setNotice(`Delivery request ${accepted.deployment_id.slice(0, 8)} accepted by Ownlayer.`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not request delivery");
    } finally {
      setBusy(false);
    }
  }

  async function promote(deployment: ManagedDeployment) {
    const production = environments.find((item) => item.name === "production");
    if (!production || !canMutate) return;
    if (
      !window.confirm(
        `Promote the exact successful development artifact ${deployment.source_commit_sha.slice(0, 12)} to production? GitHub reviewer protection may pause execution.`,
      )
    )
      return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await promoteDeployment(projectId, deployment.id, production.id);
      setNotice("Production promotion accepted by Ownlayer.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not promote the deployment");
    } finally {
      setBusy(false);
    }
  }

  async function showBuildLogs(buildId: string) {
    setBuildLogs(null);
    setError("");
    try {
      setBuildLogs(await getBuildLogs(projectId, repositoryId, buildId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Build logs are unavailable");
    }
  }

  async function showDeploymentLogs(deploymentId: string) {
    setSelectedDeploymentId(deploymentId);
    setDeploymentLogs(null);
    setError("");
    try {
      setDeploymentLogs(await getManagedDeploymentLogs(projectId, repositoryId, deploymentId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Deployment logs are unavailable");
    }
  }

  if (loading)
    return (
      <section className="panel">
        <p role="status">Loading managed delivery…</p>
      </section>
    );

  return (
    <div className="grid min-w-0 gap-5 max-[680px]:gap-4">
      <div className="flex min-h-[142px] flex-wrap items-start gap-4 max-[680px]:grid max-[680px]:min-h-0 max-[680px]:gap-3">
        {releaseDeployment && (
          <article
            className="grid h-[142px] w-[min(340px,100%)] content-start gap-1 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4"
            aria-label="Latest release"
          >
            <h2 className="m-0 text-[17px] font-semibold leading-[22px] tracking-[-0.02em] text-ownlayer-text">
              {sampleMode
                ? "Release v1.2.0"
                : `Release · ${project?.environments.find((item) => item.id === releaseDeployment.environment_id)?.name ?? "deployment"}`}
            </h2>
            <p className="m-0 text-[13px] leading-[19px] text-ownlayer-muted">
              Commit {releaseDeployment.source_commit_sha.slice(0, 7)} ·{" "}
              {releaseBuild?.execution_strategy === "customer_github_actions"
                ? "GitHub Actions"
                : "Ownlayer delivery"}
            </p>
            <p className="m-0 text-xs leading-[18px] text-ownlayer-muted">
              {releaseBuild?.artifact_digest ? "Immutable artifact · " : ""}
              {releaseDeployment.status === "ready" ? "health verified" : releaseDeployment.status}
            </p>
            <span
              className={`inline-flex min-h-8 w-[182px] items-center rounded-md px-2 py-2 text-xs font-medium leading-4 ${releaseDeployment.status === "ready" ? "bg-ownlayer-success-subtle text-ownlayer-success" : releaseDeployment.status === "failed" ? "bg-ownlayer-danger-subtle text-ownlayer-danger" : releaseDeployment.status === "requested" ? "bg-ownlayer-warning-subtle text-ownlayer-warning" : "bg-ownlayer-info-subtle text-ownlayer-info"}`}
            >
              {releaseDeployment.status === "ready"
                ? "✓  Healthy"
                : `${releaseDeployment.status === "failed" ? "!" : "↻"}  ${releaseDeployment.status}`}
            </span>
          </article>
        )}
        {!releaseDeployment && releaseBuild && (
          <article
            className="grid h-[142px] w-[min(340px,100%)] content-start gap-1 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4"
            aria-label="Latest build"
          >
            <h2 className="m-0 text-[17px] font-semibold leading-[22px] tracking-[-0.02em] text-ownlayer-text">
              Build {releaseBuild.id.slice(0, 8)}
            </h2>
            <p className="m-0 text-[13px] leading-[19px] text-ownlayer-muted">
              Commit {releaseBuild.source_commit_sha.slice(0, 8)} · Ownlayer build
            </p>
            <p className="m-0 text-xs leading-[18px] text-ownlayer-muted">
              Immutable artifact · {releaseBuild.status}
            </p>
            <span
              className={`inline-flex min-h-8 w-[182px] items-center rounded-md px-2 py-2 text-xs font-medium leading-4 ${releaseBuild.status === "succeeded" ? "bg-ownlayer-success-subtle text-ownlayer-success" : "bg-ownlayer-info-subtle text-ownlayer-info"}`}
            >
              {releaseBuild.status === "succeeded" ? "✓  Healthy" : `↻  ${releaseBuild.status}`}
            </span>
          </article>
        )}
        {recentOperations.map((operation) => (
          <span
            className={`inline-flex min-h-8 w-[182px] max-w-full items-center rounded-md px-2 py-2 text-xs font-medium leading-4 ${operation.status === "failed" ? "bg-ownlayer-danger-subtle text-ownlayer-danger" : operation.status === "requested" || operation.status === "queued" ? "bg-ownlayer-warning-subtle text-ownlayer-warning" : "bg-ownlayer-info-subtle text-ownlayer-info"}`}
            key={operation.id}
          >
            {operation.status === "failed"
              ? "!"
              : operation.status === "requested" || operation.status === "queued"
                ? "•"
                : "↻"}
            &nbsp; {operation.label}
          </span>
        ))}
        {!releaseDeployment && !releaseBuild && (
          <p className="m-0 text-ownlayer-muted">No releases are available yet.</p>
        )}
      </div>

      <section
        className="grid min-h-[350px] content-start gap-3 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-5 max-[680px]:p-4"
        aria-labelledby="delivery-output-title"
      >
        <h2
          className="m-0 text-[17px] font-semibold leading-[22px] text-ownlayer-text"
          id="delivery-output-title"
        >
          {outputDeployment ? `Operation ${outputDeployment.id.slice(0, 8)}` : "Execution output"}
        </h2>
        <p className="m-0 text-[13px] leading-[19px] text-ownlayer-muted">
          {sampleMode
            ? "Demo output · timestamps and explicit status labels · credentials redacted"
            : "Deployment output · timestamps and explicit status labels · credentials redacted"}
        </p>
        {summaryLogs &&
        outputDeployment &&
        summaryLogs.deploymentId === outputDeployment.id &&
        summaryLogs.content ? (
          <pre className="grid w-full max-w-[620px] content-start gap-2 overflow-x-auto whitespace-pre-wrap break-words font-mono text-xs leading-[18px] text-ownlayer-text">
            {summaryLogs.content
              .split(/\r?\n/)
              .filter(Boolean)
              .map((line, index) => {
                const match = line.match(/^(\d{2}:\d{2}:\d{2})\s+(.+)$/);
                return (
                  <span
                    className="grid min-h-9 grid-cols-[84px_minmax(0,1fr)] gap-3 bg-ownlayer-surface-subtle p-2"
                    key={`${index}-${line}`}
                  >
                    {match ? (
                      <>
                        <time>{match[1]}</time>
                        <span>{match[2]}</span>
                      </>
                    ) : (
                      <span>{line}</span>
                    )}
                  </span>
                );
              })}
          </pre>
        ) : (
          <p className="m-0 text-[13px] text-ownlayer-muted">
            {outputDeployment
              ? "Deployment logs are not available for this release."
              : "Build or deploy a revision to view its execution output."}
          </p>
        )}
      </section>
      <button
        className="min-h-11 w-[250px] max-w-full rounded-lg bg-ownlayer-brand px-3 py-2 text-sm font-medium text-ownlayer-brand-on disabled:cursor-not-allowed disabled:opacity-50 max-[680px]:w-full"
        onClick={() => {
          if (!controlsRef.current) return;
          controlsRef.current.open = true;
          window.setTimeout(
            () =>
              document
                .getElementById("managed-deployments")
                ?.scrollIntoView({ behavior: "smooth", block: "start" }),
            0,
          );
        }}
        disabled={!productionPromotion}
        title={
          productionPromotion
            ? "Open the supported deployment promotion controls"
            : "A healthy development deployment is required before promotion"
        }
      >
        Review production promotion
      </button>

      <details
        className="mt-5 border-t border-ownlayer-border pt-0 [&>summary]:cursor-pointer [&>summary]:py-[14px] [&>summary]:text-[13px] [&>summary]:text-ownlayer-muted [&[open]>summary]:mb-3"
        ref={controlsRef}
      >
        <summary>Build, workflow and deployment controls</summary>
        <section className="panel settings-panel" aria-labelledby="managed-delivery-title">
          <header className="panel-heading">
            <div>
              <div className="eyebrow">OWNLAYER DELIVERY</div>
              <h2 id="managed-delivery-title">Builds and customer deployments</h2>
              <p>
                Build immutable artifacts and request delivery to configured persistent environments. GitHub
                protected environments may require reviewer approval.
              </p>
            </div>
            <button className="secondary-button" onClick={() => void refresh()}>
              Refresh
            </button>
          </header>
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
          {!canMutate && (
            <p className="notice">
              Build and deployment changes are limited to project admins and developers. Your access is
              checked when you request each action.
            </p>
          )}
          {!repositoryServices.length ? (
            <p className="empty-state">Register a service for this repository before creating a build.</p>
          ) : (
            <form className="request-form" onSubmit={createBuild}>
              <label>
                Service
                <select value={serviceId} onChange={(event) => setServiceId(event.target.value)} required>
                  <option value="">Select service</option>
                  {repositoryServices.map((service) => (
                    <option key={service.service_id} value={service.service_id}>
                      {service.specification.service_name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Source branch or revision
                <input
                  required
                  value={sourceRef}
                  onChange={(event) => setSourceRef(event.target.value)}
                  placeholder="main"
                />
              </label>
              <label>
                Build architecture
                <select
                  value={architecture}
                  onChange={(event) => setArchitecture(event.target.value as typeof architecture)}
                >
                  <option value="linux_amd64">Linux amd64</option>
                  <option value="linux_arm64">Linux arm64</option>
                </select>
              </label>
              {selectedService && (
                <p className="field-hint">
                  Uses {selectedService.specification.dockerfile} with build context{" "}
                  {selectedService.specification.build_context} from the registered service configuration.
                </p>
              )}
              <button
                className="primary-button"
                disabled={busy || !canMutate || !selectedService || !sourceRef.trim()}
              >
                Queue build
              </button>
            </form>
          )}
          {builds.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Build</th>
                    <th>Status</th>
                    <th>Source revision</th>
                    <th>Execution</th>
                    <th>Artifact</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {builds.map((build) => (
                    <tr key={build.id}>
                      <td className="mono">
                        {build.id.slice(0, 8)} · gen {build.generation}
                      </td>
                      <td>
                        <span
                          className={`status ${build.status === "succeeded" ? "status-green" : build.status === "failed" ? "status-red" : "status-blue"}`}
                        >
                          {build.status}
                        </span>
                      </td>
                      <td className="mono">{build.source_commit_sha.slice(0, 12)}</td>
                      <td>
                        {build.execution_strategy === "hub_managed"
                          ? "Ownlayer managed"
                          : "Customer GitHub Actions"}
                      </td>
                      <td className="mono">{build.artifact_digest ?? "—"}</td>
                      <td>
                        <div className="actions">
                          <button className="secondary-button" onClick={() => void showBuildLogs(build.id)}>
                            Logs
                          </button>
                          {(build.status === "failed" || build.status === "cancelled") && canMutate && (
                            <button
                              className="secondary-button"
                              disabled={busy}
                              onClick={async () => {
                                setBusy(true);
                                try {
                                  await retryBuild(projectId, repositoryId, build.id);
                                  await refresh();
                                } catch (cause) {
                                  setError(cause instanceof Error ? cause.message : "Retry failed");
                                } finally {
                                  setBusy(false);
                                }
                              }}
                            >
                              Retry
                            </button>
                          )}
                          {activeBuildStatuses.has(build.status) && canMutate && (
                            <button
                              className="secondary-button"
                              disabled={busy}
                              onClick={async () => {
                                if (!window.confirm("Cancel this build?")) return;
                                setBusy(true);
                                try {
                                  await cancelBuild(projectId, repositoryId, build.id);
                                  await refresh();
                                } catch (cause) {
                                  setError(cause instanceof Error ? cause.message : "Cancellation failed");
                                } finally {
                                  setBusy(false);
                                }
                              }}
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty-state">
              No builds yet. Queue a build to create an immutable artifact from a resolved source revision.
            </p>
          )}
          {buildLogs && (
            <section aria-label="Build logs">
              <h3>Build logs · generation {buildLogs.generation}</h3>
              <pre className="log-output">{buildLogs.content || "No build output is available."}</pre>
            </section>
          )}
          <hr />
          <h3>Persistent environment delivery</h3>
          {onboardingStage !== "delivery_configured" && (
            <p className="notice">
              Configure the approved GitHub delivery workflow in{" "}
              <Link href={`/dashboard/projects/${projectId}/hosting`}>Hosting setup</Link> before deploying.
              Delivery stays disabled until this prerequisite is complete.
            </p>
          )}
          {!environments.length ? (
            <p className="empty-state">
              Create persistent development and production environments before deploying.
            </p>
          ) : (
            <div className="request-form">
              <label>
                Target environment
                <select value={environmentId} onChange={(event) => setEnvironmentId(event.target.value)}>
                  <option value="">Select configured environment</option>
                  {environments.map((environment) => (
                    <option value={environment.id} key={environment.id}>
                      {environment.name}
                      {environment.domain ? ` · ${environment.domain}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <p className="field-hint">
                {selectedEnvironment?.customer_server_id
                  ? `Assigned customer server ${selectedEnvironment.customer_server_id.slice(0, 8)}.`
                  : "This environment has no customer server assigned yet."}
              </p>
              <button
                className="primary-button"
                disabled={busy || !canDeploy || !selectedBuild}
                onClick={() => selectedBuild && void deploy(selectedBuild)}
              >
                {busy
                  ? "Submitting…"
                  : `Deploy latest successful build${selectedEnvironment?.name === "production" ? " to production" : " to development"}`}
              </button>
            </div>
          )}
          {managedDeployments.length ? (
            <div className="table-scroll" id="managed-deployments">
              <table>
                <thead>
                  <tr>
                    <th>Deployment</th>
                    <th>Environment</th>
                    <th>Status</th>
                    <th>Source</th>
                    <th>Endpoint</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {managedDeployments.map((deployment) => {
                    const environment = project?.environments.find(
                      (item) => item.id === deployment.environment_id,
                    );
                    return (
                      <tr key={deployment.id}>
                        <td className="mono">
                          {deployment.id.slice(0, 8)} · gen {deployment.generation}
                        </td>
                        <td>{environment?.name ?? deployment.environment_id.slice(0, 8)}</td>
                        <td>
                          <span
                            className={`status ${deployment.status === "ready" ? "status-green" : deployment.status === "failed" ? "status-red" : "status-blue"}`}
                          >
                            {deployment.status}
                          </span>
                        </td>
                        <td className="mono">{deployment.source_commit_sha.slice(0, 12)}</td>
                        <td>
                          {deployment.endpoint ? (
                            <a href={deployment.endpoint} target="_blank" rel="noreferrer">
                              Open endpoint ↗
                            </a>
                          ) : (
                            (deployment.failure_code ?? "—")
                          )}
                        </td>
                        <td>
                          <div className="actions">
                            <button
                              className="secondary-button"
                              onClick={() => void showDeploymentLogs(deployment.id)}
                            >
                              Logs
                            </button>
                            {environment?.name === "development" && deployment.status === "ready" && (
                              <button
                                className="secondary-button"
                                disabled={busy || !canMutate}
                                onClick={() => void promote(deployment)}
                              >
                                Promote
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty-state">No Ownlayer managed deployments are recorded for this repository.</p>
          )}
          {deploymentLogs && (
            <section aria-label="Deployment logs">
              <h3>
                Deployment logs · {selectedDeploymentId.slice(0, 8)} · generation {deploymentLogs.generation}
              </h3>
              <pre className="log-output">
                {deploymentLogs.content || "No deployment output is available."}
              </pre>
            </section>
          )}
          <p className="field-hint">
            Ownlayer managed deployment records are shown here. GitHub Actions deployment records remain in
            the Provider deployments tab above.
          </p>
        </section>
      </details>
    </div>
  );
}
