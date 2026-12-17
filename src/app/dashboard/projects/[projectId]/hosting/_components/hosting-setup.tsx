"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ApiError, isStaleRequest } from "@/lib/api/client";
import {
  configureDeliveryEnvironments,
  acceptMergedConfiguration,
  getConfigurationPullRequestStatus,
  listHostingBlueprints,
  proposeHostingConfiguration,
  selectHostingBlueprint,
} from "@/lib/api/hosting";
import type { ConfigurationPullRequestStatus, HostingBlueprint } from "@/lib/api/hosting";
import { listCustomerServers } from "@/lib/api/infrastructure";
import type { CustomerServer } from "@/lib/api/infrastructure";
import type { ProjectRepository } from "@/lib/api/contracts";
import {
  getProjectOnboarding,
  getSourcePreparation,
  listRepositories,
  type ProjectOnboarding,
  type SourcePreparation,
} from "@/lib/api/repositories";
import { listProjectServices } from "@/lib/api/services";
import type { ProjectService } from "@/lib/api/services";
import { useWorkspace } from "@/providers/workspace-provider";
import { isSampleWorkspaceEnabled } from "@/lib/api/sample-workspace";
import { HostingExecutionStatus } from "./hosting-execution-status";

export function HostingSetup() {
  const { project, organizations, principal } = useWorkspace();
  const projectId = project?.project_id ?? "";
  const organizationId = project?.organization_id ?? "";
  const organization = organizations.find((item) => item.organization_id === organizationId);
  const isAdmin =
    principal?.memberships.some(
      (membership) => membership.project_id === projectId && membership.role === "admin",
    ) ?? false;
  const canManage = isAdmin || ["owner", "admin"].includes(organization?.role ?? "");
  const [onboarding, setOnboarding] = useState<ProjectOnboarding | null>(null);
  const [blueprints, setBlueprints] = useState<HostingBlueprint[]>([]);
  const [services, setServices] = useState<ProjectService[]>([]);
  const [repositories, setRepositories] = useState<ProjectRepository[]>([]);
  const [servers, setServers] = useState<CustomerServer[]>([]);
  const [sourcePreparation, setSourcePreparation] = useState<SourcePreparation | null>(null);
  const [pullRequest, setPullRequest] = useState<ConfigurationPullRequestStatus | null>(null);
  const [sourcePreparationId, setSourcePreparationId] = useState("");
  const [blueprintId, setBlueprintId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [developmentEnvironmentId, setDevelopmentEnvironmentId] = useState("");
  const [productionEnvironmentId, setProductionEnvironmentId] = useState("");
  const [developmentServerId, setDevelopmentServerId] = useState("");
  const [productionServerId, setProductionServerId] = useState("");
  const [developmentDomain, setDevelopmentDomain] = useState("");
  const [productionDomain, setProductionDomain] = useState("");
  const [reviewerIds, setReviewerIds] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showBlueprint, setShowBlueprint] = useState(false);
  const [sampleFrame, setSampleFrame] = useState<"configuration-approval" | "production-approval" | "">("");
  const [sampleApprovalComplete, setSampleApprovalComplete] = useState(false);

  const persistentEnvironments = useMemo(
    () => project?.environments.filter((environment) => environment.lifetime === "persistent") ?? [],
    [project?.environments],
  );
  const verifiedServers = useMemo(() => servers.filter((server) => server.status === "verified"), [servers]);

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      if (!projectId || !organizationId) return;
      setLoading(true);
      setError("");
      const [onboardingResult, blueprintResult, serviceResult, serverResult, repositoryResult] =
        await Promise.allSettled([
          getProjectOnboarding(projectId, signal),
          listHostingBlueprints(projectId, signal),
          listProjectServices(projectId, signal),
          listCustomerServers(organizationId, signal),
          listRepositories(projectId, signal),
        ]);
      if (signal?.aborted) return;
      if (onboardingResult.status === "fulfilled") {
        setOnboarding(onboardingResult.value);
        setSourcePreparationId((current) => current || onboardingResult.value.source_preparation_id || "");
        setBlueprintId((current) => current || onboardingResult.value.blueprint_id || "");
        setServiceId((current) => current || onboardingResult.value.service_id || "");
        setDevelopmentEnvironmentId(
          (current) => current || onboardingResult.value.development_environment_id || "",
        );
        setProductionEnvironmentId(
          (current) => current || onboardingResult.value.production_environment_id || "",
        );
        setDevelopmentServerId((current) => current || onboardingResult.value.development_server_id || "");
        setProductionServerId((current) => current || onboardingResult.value.production_server_id || "");
        setDevelopmentDomain((current) => current || onboardingResult.value.development_domain || "");
        setProductionDomain((current) => current || onboardingResult.value.production_domain || "");
        if (
          ["configuration_proposed", "configuration_accepted", "delivery_configured"].includes(
            onboardingResult.value.stage,
          )
        ) {
          try {
            setPullRequest(await getConfigurationPullRequestStatus(projectId, signal));
          } catch (cause) {
            if (
              !signal?.aborted &&
              !(cause instanceof ApiError && cause.status === 404) &&
              !isStaleRequest(cause)
            )
              setError(cause instanceof Error ? cause.message : "Could not refresh the configuration review");
          }
        } else setPullRequest(null);
      } else
        setError(
          onboardingResult.reason instanceof Error
            ? onboardingResult.reason.message
            : "Hosting setup is unavailable",
        );
      if (blueprintResult.status === "fulfilled") {
        setBlueprints(blueprintResult.value);
        setBlueprintId((current) => current || blueprintResult.value[0]?.id || "");
      }
      if (serviceResult.status === "fulfilled") setServices(serviceResult.value);
      if (repositoryResult.status === "fulfilled") setRepositories(repositoryResult.value);
      if (serverResult.status === "fulfilled") setServers(serverResult.value);
      else if (onboardingResult.status === "fulfilled")
        setError(
          serverResult.reason instanceof Error
            ? serverResult.reason.message
            : "Organization servers are unavailable",
        );
      setLoading(false);
    },
    [projectId, organizationId],
  );

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      const savedId = window.sessionStorage.getItem(`ownlayer:source-preparation:${projectId}`);
      if (savedId) setSourcePreparationId((current) => current || savedId);
      void refresh(controller.signal);
    });
    return () => controller.abort();
  }, [projectId, refresh]);

  useEffect(() => {
    if (!projectId || !sourcePreparationId.trim()) {
      return;
    }
    const controller = new AbortController();
    queueMicrotask(() => {
      void getSourcePreparation(projectId, sourcePreparationId.trim(), controller.signal)
        .then((result) => {
          if (!controller.signal.aborted) setSourcePreparation(result);
        })
        .catch((cause) => {
          if (!controller.signal.aborted && !isStaleRequest(cause)) {
            setSourcePreparation(null);
            setError(cause instanceof Error ? cause.message : "Source preparation could not be verified");
          }
        });
    });
    return () => controller.abort();
  }, [projectId, sourcePreparationId]);

  async function selectBlueprint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectId || !blueprintId || !sourcePreparationId) return;
    setBusy(true);
    setError("");
    setNotice("");
    const blueprint = blueprints.find((item) => item.id === blueprintId);
    if (!blueprint) {
      setBusy(false);
      setError("Select an available hosting blueprint.");
      return;
    }
    try {
      await selectHostingBlueprint(projectId, {
        blueprint_id: blueprint.id,
        blueprint_version: blueprint.version,
        service_id: serviceId,
        source_preparation_id: sourcePreparationId.trim(),
        development_environment_id: developmentEnvironmentId,
        production_environment_id: productionEnvironmentId,
        development_server_id: developmentServerId,
        production_server_id: productionServerId,
        development_domain: developmentDomain.trim(),
        production_domain: productionDomain.trim(),
      });
      setNotice("Hosting blueprint selected. Review the configuration before publishing its pull request.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not select the hosting blueprint");
    } finally {
      setBusy(false);
    }
  }

  async function publishConfiguration() {
    if (!projectId) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await proposeHostingConfiguration(projectId);
      setNotice(`Configuration pull request #${result.pull_request_number} is ready for review.`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not publish the configuration proposal");
    } finally {
      setBusy(false);
    }
  }

  async function refreshPullRequest() {
    if (!projectId) return;
    setBusy(true);
    setError("");
    try {
      setPullRequest(await getConfigurationPullRequestStatus(projectId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not refresh pull request status");
    } finally {
      setBusy(false);
    }
  }

  async function acceptConfiguration() {
    if (!projectId || !pullRequest?.merged || !pullRequest.current_proposal_revision) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await acceptMergedConfiguration(projectId);
      setNotice("The merged configuration is accepted.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Configuration could not be accepted");
    } finally {
      setBusy(false);
    }
  }

  async function setupDelivery() {
    if (!projectId) return;
    const ids = reviewerIds
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);
    if (
      !ids.length ||
      ids.some((id) => !Number.isSafeInteger(id) || id < 1) ||
      new Set(ids).size !== ids.length
    ) {
      setError("Enter one or more distinct positive GitHub account IDs.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await configureDeliveryEnvironments(projectId, ids);
      setNotice("GitHub development and production environments are configured.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not configure delivery environments");
    } finally {
      setBusy(false);
    }
  }

  if (loading)
    return (
      <div className="content-wrap">
        <p role="status">Loading hosting prerequisites…</p>
      </div>
    );

  const stage = onboarding?.stage ?? "draft";
  const selectedService = services.find((service) => service.service_id === serviceId);
  const selectedRepository = repositories.find(
    (repository) => repository.id === selectedService?.source_repository_id,
  );
  const sourceReady =
    sourcePreparation?.status === "succeeded" &&
    selectedService?.source_repository_id === sourcePreparation.repository_id;
  const canSelect =
    canManage &&
    sourceReady &&
    !!serviceId &&
    !!developmentEnvironmentId &&
    !!productionEnvironmentId &&
    !!developmentServerId &&
    !!productionServerId &&
    developmentServerId !== productionServerId &&
    !!developmentDomain &&
    !!productionDomain &&
    developmentDomain !== productionDomain;
  const domainPattern = "([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z]{2,63}";
  const deliveryConfigured = ["delivery_configured", "complete"].includes(stage);
  // Keep the screen aligned with the backend's current onboarding stage. The
  // previous `stage !== "draft"` checks rendered blueprint selection, PR review
  // and delivery configuration together as soon as source was ready.
  const blueprintSelectionStep =
    stage === "source_ready" ||
    (stage === "draft" && showBlueprint) ||
    (stage === "blueprint_selected" && showBlueprint);
  const architectureReviewStep = stage === "blueprint_selected" && !showBlueprint;
  const configurationStep =
    [
      "blueprint_selected",
      "configuration_proposed",
      "configuration_accepted",
      "delivery_configured",
      "complete",
    ].includes(stage) &&
    !blueprintSelectionStep &&
    !architectureReviewStep;
  const deliveryStep = ["configuration_accepted", "delivery_configured", "complete"].includes(stage);
  const architectureReviewed = [
    "configuration_proposed",
    "configuration_accepted",
    "delivery_configured",
    "complete",
  ].includes(stage);
  const steps = [
    { id: "source", label: "Source", complete: sourceReady || blueprintSelectionStep },
    {
      id: "services",
      label: "Services",
      complete: !!serviceId || blueprintSelectionStep,
    },
    {
      id: "infrastructure",
      label: "Infrastructure",
      complete: canSelect || stage === "blueprint_selected" || architectureReviewed,
    },
    { id: "architecture", label: "Architecture review", complete: architectureReviewed },
    { id: "launch", label: "Launch", complete: deliveryConfigured },
  ];
  const activeStep = steps.findIndex((step) => !step.complete);
  const activeStepIndex = activeStep < 0 ? steps.length - 1 : activeStep;

  if (isSampleWorkspaceEnabled() && sampleFrame) {
    const configurationApproval = sampleFrame === "configuration-approval";
    return (
      <div className="content-wrap">
        <header className="page-heading mt-2">
          <div>
            <div className="eyebrow">SAMPLE WORKSPACE · PREVIEW ONLY</div>
            <h1>{configurationApproval ? "Approve configuration changes" : "Development is verified"}</h1>
            <p>
              {configurationApproval
                ? "The customer reviews and merges the generated configuration in GitHub."
                : "Promote the tested immutable artifact after a separate production approval."}
            </p>
          </div>
          <button className="secondary-button" onClick={() => setSampleFrame("")}>
            Exit preview
          </button>
        </header>
        <div className="grid grid-cols-[minmax(0,1fr)_250px] items-start gap-6 max-[900px]:grid-cols-1">
          <div className="grid content-start gap-4">
            <ol
              aria-label="Hosting setup progress"
              className="m-0 grid list-none grid-cols-5 gap-2 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4 text-xs max-[700px]:grid-cols-1"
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
                  <h2 className="m-0 text-[17px] font-semibold">Configuration PR #18</h2>
                  <p className="mb-0 mt-2 text-sm text-ownlayer-muted">
                    studio-north/atlas-api · Awaiting review · Sample data
                  </p>
                </section>
                <section className="rounded-lg border border-ownlayer-border bg-ownlayer-surface p-5">
                  <h2 className="mb-3 mt-0 text-[17px] font-semibold">Proposed files</h2>
                  <ul className="m-0 grid list-none gap-2 p-0 font-mono text-xs text-ownlayer-text">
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
                  <button className="secondary-button" onClick={() => setSampleFrame("")}>
                    Back
                  </button>
                  <button className="primary-button" onClick={() => setSampleFrame("production-approval")}>
                    Simulate approved merge
                  </button>
                </div>
              </>
            ) : (
              <>
                <section className="grid max-w-[360px] gap-2 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-4">
                  <h2 className="m-0 text-[17px] font-semibold">Release v1.2.0</h2>
                  <p className="m-0 text-[13px] text-ownlayer-muted">Commit 2f09b31 · Development verified</p>
                  <p className="m-0 text-xs text-ownlayer-muted">sha256:7f01…c942 · sample</p>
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
                <section className="grid max-w-[500px] gap-3 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-5">
                  <h2 className="m-0 text-[17px] font-semibold">Approve production promotion</h2>
                  <p className="m-0 text-sm text-ownlayer-muted">
                    Deploy the tested artifact. Database storage is preserved. Approval is required.
                  </p>
                  {sampleApprovalComplete ? (
                    <p
                      role="status"
                      className="m-0 rounded-md bg-ownlayer-success-subtle p-3 text-sm text-ownlayer-success"
                    >
                      Sample approval recorded locally. No deployment was sent.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-3">
                      <button
                        className="secondary-button"
                        onClick={() => setSampleFrame("configuration-approval")}
                      >
                        Cancel
                      </button>
                      <button className="primary-button" onClick={() => setSampleApprovalComplete(true)}>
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

  if (deliveryConfigured && onboarding) {
    return (
      <HostingExecutionStatus
        projectId={projectId}
        onboarding={onboarding}
        repository={selectedRepository}
        service={selectedService}
        blueprint={blueprints.find((blueprint) => blueprint.id === onboarding.blueprint_id)}
        pullRequest={pullRequest}
        sourceReady={sourceReady}
        onRefresh={() => void refresh()}
        refreshing={loading || busy}
      />
    );
  }

  return (
    <div className="content-wrap">
      <header className="page-heading mt-2">
        <div>
          <h1>
            {blueprintSelectionStep
              ? "Select hosting blueprint"
              : architectureReviewStep
                ? "Review architecture"
                : "Hosting setup"}
          </h1>
          <p>
            {blueprintSelectionStep
              ? "Assign a service and two distinct verified customer servers to persistent environments."
              : architectureReviewStep
                ? "Review the source, runtime and customer infrastructure before creating a configuration pull request."
                : "Prepare your application for customer-owned delivery."}
          </p>
        </div>
        {stage !== "draft" && (
          <button className="secondary-button" onClick={() => void refresh()} disabled={busy}>
            Refresh
          </button>
        )}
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
      {!canManage && (
        <p className="notice">Hosting setup changes require project or organization administrator access.</p>
      )}
      <nav
        className="my-[22px] overflow-hidden rounded-lg border border-ownlayer-border bg-ownlayer-surface"
        aria-label="Hosting setup steps"
      >
        <ol className="m-0 grid list-none grid-cols-5 gap-1 p-1 max-[760px]:grid-cols-1">
          {steps.map((step, index) => (
            <li key={step.id} className="min-w-0">
              <a
                href={`#hosting-step-${step.id}`}
                aria-current={index === activeStepIndex ? "step" : undefined}
                className={`grid min-h-[42px] grid-cols-[28px_minmax(0,1fr)] content-center items-center gap-x-[9px] gap-y-0.5 rounded-md p-2 text-xs hover:bg-ownlayer-surface-hover hover:text-ownlayer-text max-[760px]:min-h-[52px] ${step.complete ? "text-ownlayer-success" : index === activeStepIndex ? "bg-ownlayer-surface-raised text-ownlayer-brand" : "text-ownlayer-muted"}`}
              >
                <span
                  className={`row-span-2 grid size-[26px] place-items-center rounded-full border font-mono text-xs ${step.complete ? "border-ownlayer-success bg-ownlayer-success-subtle text-ownlayer-success" : index === activeStepIndex ? "border-ownlayer-brand bg-ownlayer-brand-subtle text-ownlayer-brand" : "border-ownlayer-border text-ownlayer-muted"}`}
                >
                  {step.complete ? "✓" : index + 1}
                </span>
                <span>{step.label}</span>
                <small className="text-[10px] text-ownlayer-muted">
                  {step.complete ? "Complete" : index === activeStepIndex ? "In progress" : "Up next"}
                </small>
              </a>
            </li>
          ))}
        </ol>
      </nav>
      {stage === "draft" && !showBlueprint ? (
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(250px,0.98fr)] items-start gap-6 max-[760px]:grid-cols-1 max-[760px]:gap-4">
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
                  className="primary-button min-h-11 min-w-[158px] max-[760px]:w-full"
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
                  className="secondary-button min-h-11 min-w-[158px] max-[760px]:w-full"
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
                  className="secondary-button min-h-11 min-w-[158px] max-[760px]:w-full"
                  href={`/dashboard/projects/${projectId}/infrastructure`}
                >
                  Infrastructure
                </Link>
              </li>
            </ol>
            <div className="my-[14px] grid gap-1.5 rounded-md bg-ownlayer-surface-raised px-[14px] py-3 text-xs">
              <strong className="text-ownlayer-brand">Before hosting setup</strong>
              <p className="m-0 leading-[18px] text-ownlayer-muted">
                A completed source inspection, service and two verified customer servers are required.
              </p>
            </div>
            <button className="primary-button" type="button" onClick={() => setShowBlueprint(true)}>
              Continue to blueprint
            </button>
            {isSampleWorkspaceEnabled() && (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-ownlayer-border pt-3">
                <span className="w-full text-xs text-ownlayer-muted">Preview later workflow frames</span>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setSampleFrame("configuration-approval")}
                >
                  Configuration approval
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setSampleFrame("production-approval")}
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
                <dd className="m-0 text-[13px]">{project?.name ?? "Project"}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-ownlayer-muted">Hosting</dt>
                <dd className="m-0 text-[13px]">
                  {servers.find((server) => server.status === "verified")?.name ?? "Customer VPS"}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-ownlayer-muted">Delivery</dt>
                <dd className="m-0 text-[13px]">{services.length ? "GitHub Actions" : "Not configured"}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-ownlayer-muted">Configuration</dt>
                <dd className="m-0 text-[13px]">Not reviewed</dd>
              </div>
            </dl>
          </aside>
        </div>
      ) : (
        <>
          {blueprintSelectionStep && (
            <div className="grid grid-cols-[minmax(0,2fr)_minmax(250px,0.98fr)] items-start gap-6 max-[760px]:grid-cols-1 max-[760px]:gap-4">
              <section
                id="hosting-step-architecture"
                className="panel settings-panel m-0 w-full max-w-none scroll-mt-6 p-6 max-[760px]:p-4 [&>.panel-heading]:mb-3 [&>.panel-heading_h2]:text-[17px]"
                aria-labelledby="blueprint-title"
              >
                <header className="panel-heading">
                  <div>
                    <h2 id="blueprint-title">Application configuration</h2>
                  </div>
                </header>
                {!blueprints.length && (
                  <p className="empty-state">No hosting blueprint is available for this project.</p>
                )}
                <form
                  className="request-form mt-0 grid max-w-none grid-cols-2 gap-x-4 gap-y-[10px] max-[760px]:grid-cols-1 [&>label[id=hosting-step-source]]:col-span-full [&>.field-hint]:col-span-full [&>.field-hint]:m-0 [&>.field-hint]:mt-[-4px] [&>.field-hint]:max-w-none [&>.field-hint]:text-[11px] [&>a]:col-span-full [&>div]:col-span-full"
                  onSubmit={selectBlueprint}
                >
                  <label>
                    Blueprint
                    <select
                      required
                      value={blueprintId}
                      aria-describedby="blueprint-description"
                      onChange={(event) => setBlueprintId(event.target.value)}
                    >
                      {blueprints.map((blueprint) => (
                        <option key={`${blueprint.id}:${blueprint.version}`} value={blueprint.id}>
                          {blueprint.name} · v{blueprint.version}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label id="hosting-step-services">
                    Service
                    <select required value={serviceId} onChange={(event) => setServiceId(event.target.value)}>
                      <option value="">Choose a registered service</option>
                      {services.map((service) => (
                        <option key={service.service_id} value={service.service_id}>
                          {service.specification.service_name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <span id="blueprint-description" className="visually-hidden">
                    {blueprints.find((item) => item.id === blueprintId)?.description ?? ""}
                  </span>
                  <label className="col-span-full" id="hosting-step-source">
                    Completed source preparation ID
                    <input
                      required
                      value={sourcePreparationId}
                      onChange={(event) => {
                        setSourcePreparationId(event.target.value);
                        setSourcePreparation(null);
                      }}
                      placeholder="Inspect source from the repository page first"
                    />
                  </label>
                  {sourcePreparationId && (
                    <p role={sourceReady ? "status" : "note"} className="field-hint">
                      {!sourcePreparation
                        ? "Checking source preparation…"
                        : sourcePreparation.status !== "succeeded"
                          ? `Source inspection is ${sourcePreparation.status}.`
                          : selectedService &&
                              selectedService.source_repository_id !== sourcePreparation.repository_id
                            ? "This inspected repository does not match the selected service."
                            : `Source revision ${sourcePreparation.inspection?.commit_sha.slice(0, 12) ?? "verified"} is ready.`}
                    </p>
                  )}
                  <label id="hosting-step-infrastructure">
                    Development environment
                    <select
                      required
                      value={developmentEnvironmentId}
                      onChange={(event) => setDevelopmentEnvironmentId(event.target.value)}
                    >
                      <option value="">Choose development</option>
                      {persistentEnvironments
                        .filter((environment) => environment.name === "development")
                        .map((environment) => (
                          <option key={environment.id} value={environment.id}>
                            {environment.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Production environment
                    <select
                      required
                      value={productionEnvironmentId}
                      onChange={(event) => setProductionEnvironmentId(event.target.value)}
                    >
                      <option value="">Choose production</option>
                      {persistentEnvironments
                        .filter((environment) => environment.name === "production")
                        .map((environment) => (
                          <option key={environment.id} value={environment.id}>
                            {environment.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Development server
                    <select
                      required
                      value={developmentServerId}
                      onChange={(event) => setDevelopmentServerId(event.target.value)}
                    >
                      <option value="">Choose verified server</option>
                      {verifiedServers.map((server) => (
                        <option key={server.server_id} value={server.server_id}>
                          {server.name} · {server.hostname}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Production server
                    <select
                      required
                      value={productionServerId}
                      onChange={(event) => setProductionServerId(event.target.value)}
                    >
                      <option value="">Choose a different verified server</option>
                      {verifiedServers
                        .filter((server) => server.server_id !== developmentServerId)
                        .map((server) => (
                          <option key={server.server_id} value={server.server_id}>
                            {server.name} · {server.hostname}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Development domain
                    <input
                      required
                      pattern={domainPattern}
                      value={developmentDomain}
                      onChange={(event) => setDevelopmentDomain(event.target.value)}
                      placeholder="dev.example.com"
                    />
                  </label>
                  <label>
                    Production domain
                    <input
                      required
                      pattern={domainPattern}
                      value={productionDomain}
                      onChange={(event) => setProductionDomain(event.target.value)}
                      placeholder="app.example.com"
                    />
                  </label>
                  <p className="field-hint">Domains must be distinct public DNS names.</p>
                  <div className="col-span-full mt-0.5 flex flex-wrap items-center gap-2">
                    <button className="primary-button" disabled={busy || !canManage || !canSelect}>
                      {busy
                        ? "Saving…"
                        : stage === "draft"
                          ? "Select blueprint"
                          : "Update blueprint selection"}
                    </button>
                    <Link
                      className="secondary-button"
                      href={`/dashboard/projects/${projectId}/infrastructure`}
                    >
                      Register server
                    </Link>
                  </div>
                </form>
              </section>
              <aside className="grid gap-3">
                <section className="m-0 rounded-lg border border-ownlayer-border bg-ownlayer-surface p-6 max-[760px]:p-4 [&>h2]:mb-3 [&>h2]:mt-0 [&>h2]:text-[17px] [&>ul]:m-0 [&>ul]:grid [&>ul]:list-none [&>ul]:p-0 [&>ul>li]:flex [&>ul>li]:items-start [&>ul>li]:gap-[10px] [&>ul>li]:border-t [&>ul>li]:border-ownlayer-border [&>ul>li]:py-[10px] [&>ul>li>div]:grid [&>ul>li>div]:gap-1 [&>ul>li>div>strong]:text-xs [&>ul>li>div>strong]:font-semibold [&>ul>li>div>small]:text-[11px] [&>ul>li>div>small]:text-ownlayer-muted">
                  <h2>Prerequisites</h2>
                  <ul>
                    <li>
                      <span className="grid size-6 shrink-0 place-items-center rounded-md bg-ownlayer-brand-subtle text-[13px] font-semibold text-ownlayer-brand">
                        {sourceReady ? "✓" : "•"}
                      </span>
                      <div>
                        <strong>Source inspection</strong>
                        <small>{sourceReady ? "Verified revision" : "Required"}</small>
                      </div>
                    </li>
                    <li>
                      <span className="grid size-6 shrink-0 place-items-center rounded-md bg-ownlayer-brand-subtle text-[13px] font-semibold text-ownlayer-brand">
                        {serviceId ? "✓" : "•"}
                      </span>
                      <div>
                        <strong>Service</strong>
                        <small>{selectedService?.specification.service_name ?? "Choose a service"}</small>
                      </div>
                    </li>
                    <li>
                      <span className="grid size-6 shrink-0 place-items-center rounded-md bg-ownlayer-brand-subtle text-[13px] font-semibold text-ownlayer-brand">
                        {developmentEnvironmentId && productionEnvironmentId ? "✓" : "•"}
                      </span>
                      <div>
                        <strong>Environments</strong>
                        <small>
                          {developmentEnvironmentId && productionEnvironmentId
                            ? "Development · Production"
                            : "Persistent environments required"}
                        </small>
                      </div>
                    </li>
                    <li>
                      <span className="grid size-6 shrink-0 place-items-center rounded-md bg-ownlayer-brand-subtle text-[13px] font-semibold text-ownlayer-brand">
                        {verifiedServers.length >= 2 ? "✓" : "•"}
                      </span>
                      <div>
                        <strong>Servers</strong>
                        <small>{verifiedServers.length} of 2 verified targets</small>
                      </div>
                    </li>
                  </ul>
                </section>
                <section className="grid gap-1.5 rounded-lg bg-ownlayer-success-subtle p-4 text-xs text-ownlayer-text">
                  <strong className="text-ownlayer-success">Your infrastructure</strong>
                  <p className="m-0 leading-[18px]">
                    No purchase is required. The selected servers remain yours.
                  </p>
                </section>
              </aside>
            </div>
          )}
          {architectureReviewStep && (
            <div className="grid grid-cols-[minmax(0,720px)_minmax(280px,352px)] items-start gap-6 max-[1100px]:grid-cols-1">
              <section className="panel m-0 grid gap-3 p-[18px]" aria-labelledby="architecture-review-title">
                <div className="grid gap-[14px] rounded-xl border border-ownlayer-border bg-ownlayer-subtle p-[18px]">
                  <h2 className="m-0 text-lg" id="architecture-review-title">
                    Customer-owned delivery
                  </h2>
                  <div className="grid grid-cols-[minmax(0,1fr)_20px_minmax(0,1fr)_20px_minmax(0,1fr)] items-center gap-2">
                    <div className="grid min-h-[74px] min-w-0 content-center gap-[5px] rounded-xl border border-ownlayer-border bg-ownlayer-surface p-3">
                      <strong>Repository</strong>
                      <span className="overflow-hidden text-ellipsis whitespace-nowrap text-xs text-ownlayer-muted">
                        {selectedRepository?.provider === "github"
                          ? `GitHub · ${selectedRepository.default_branch}`
                          : (selectedRepository?.slug ?? "Connected source")}
                      </span>
                    </div>
                    <span className="text-center text-xl text-ownlayer-muted" aria-hidden="true">
                      →
                    </span>
                    <div className="grid min-h-[74px] min-w-0 content-center gap-[5px] rounded-xl border border-ownlayer-border bg-ownlayer-surface p-3">
                      <strong>Build</strong>
                      <span className="overflow-hidden text-ellipsis whitespace-nowrap text-xs text-ownlayer-muted">
                        {selectedRepository?.provider === "github" ? "GitHub Actions" : "Connected workflow"}
                      </span>
                    </div>
                    <span className="text-center text-xl text-ownlayer-muted" aria-hidden="true">
                      →
                    </span>
                    <div className="grid min-h-[74px] min-w-0 content-center gap-[5px] rounded-xl border border-ownlayer-border bg-ownlayer-surface p-3">
                      <strong>Hosts</strong>
                      <span className="overflow-hidden text-ellipsis whitespace-nowrap text-xs text-ownlayer-muted">
                        {verifiedServers.length} verified VPS
                      </span>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    {
                      label: "Development",
                      serverId: developmentServerId,
                      domain: developmentDomain,
                      delivery: "Automatic delivery",
                    },
                    {
                      label: "Production",
                      serverId: productionServerId,
                      domain: productionDomain,
                      delivery: "Separate approval",
                    },
                  ].map((environment) => {
                    const server = servers.find((item) => item.server_id === environment.serverId);
                    return (
                      <section
                        key={environment.label}
                        className="grid min-w-0 gap-2 rounded-xl border border-ownlayer-border bg-ownlayer-subtle p-4"
                      >
                        <h3>{environment.label}</h3>
                        <p className="m-0 break-words text-[13px] text-ownlayer-muted">
                          {environment.domain || "Domain not configured"}
                        </p>
                        <span className="justify-self-start rounded-md bg-ownlayer-success-subtle px-2 py-[7px] text-xs text-ownlayer-success">
                          ✓ Verified server
                        </span>
                        <strong className="text-[13px]">{environment.delivery}</strong>
                        {server && <small className="text-[11px] text-ownlayer-muted">{server.name}</small>}
                      </section>
                    );
                  })}
                </div>
                <aside className="grid gap-[6px] rounded-lg bg-ownlayer-info-subtle p-[14px] text-[13px]">
                  <strong className="text-ownlayer-info">Review in GitHub before deployment</strong>
                  <p className="m-0 leading-[1.4]">
                    Ownlayer creates a configuration pull request. It does not apply the proposed changes
                    automatically.
                  </p>
                </aside>
                <div className="flex flex-wrap gap-3">
                  <button
                    className="primary-button"
                    onClick={() => void publishConfiguration()}
                    disabled={busy || !canManage}
                  >
                    Create configuration PR
                  </button>
                  <button className="secondary-button" type="button" onClick={() => setShowBlueprint(true)}>
                    Back
                  </button>
                </div>
              </section>
              <aside className="panel m-0 grid gap-3 p-6">
                <h2 className="m-0 text-lg">Configuration summary</h2>
                <p>Selected blueprint details.</p>
                {[
                  ["Repository", selectedRepository?.slug ?? "Connected repository"],
                  [
                    "Runtime",
                    selectedService
                      ? `${selectedService.specification.service_name} · ${selectedService.specification.port} · customer VPS`
                      : "Registered service · customer VPS",
                  ],
                  [
                    "Revision",
                    (sourcePreparation?.inspection?.commit_sha ?? onboarding?.source_commit_sha)?.slice(
                      0,
                      7,
                    ) ?? "Verified source",
                  ],
                  [
                    "Delivery",
                    selectedRepository?.provider === "github"
                      ? "GitHub Actions"
                      : "Connected provider workflow",
                  ],
                ].map(([label, value]) => (
                  <div className="grid gap-1 border-t border-ownlayer-border pt-3" key={label}>
                    <span className="text-xs text-ownlayer-muted">{label}</span>
                    <strong className="break-words text-sm font-medium">{value}</strong>
                  </div>
                ))}
              </aside>
            </div>
          )}
          {configurationStep && (
            <>
              <section
                id="hosting-step-launch"
                className="panel settings-panel m-0 scroll-mt-6"
                aria-labelledby="configuration-title"
              >
                <header className="panel-heading">
                  <div>
                    <div className="eyebrow">STEP 5 / LAUNCH</div>
                    <h2 id="configuration-title">Configuration pull request</h2>
                    <p>
                      Ownlayer creates a pull request in your connected repository. Review and merge it in
                      GitHub; deployment configuration is not applied automatically.
                    </p>
                  </div>
                </header>
                {onboarding?.configuration_pull_request_url && (
                  <p>
                    <a href={onboarding.configuration_pull_request_url} target="_blank" rel="noreferrer">
                      Open configuration pull request ↗
                    </a>
                  </p>
                )}
                {stage === "blueprint_selected" && (
                  <button
                    className="primary-button"
                    disabled={busy || !canManage}
                    onClick={() => void publishConfiguration()}
                  >
                    {busy ? "Publishing…" : "Create configuration pull request"}
                  </button>
                )}
                {["configuration_proposed", "configuration_accepted", "delivery_configured"].includes(
                  stage,
                ) && (
                  <div className="request-form">
                    <button
                      className="secondary-button"
                      disabled={busy}
                      onClick={() => void refreshPullRequest()}
                    >
                      {busy ? "Checking…" : "Refresh GitHub review status"}
                    </button>
                    {pullRequest && (
                      <>
                        <p role="status">
                          Pull request #{pullRequest.pull_request_number} ·{" "}
                          {pullRequest.merged ? "Merged" : pullRequest.state} ·{" "}
                          {pullRequest.approved_review_count} approvals ·{" "}
                          {pullRequest.current_proposal_revision ? "Current proposal" : "Proposal changed"}
                        </p>
                        <dl className="mt-[14px] grid gap-[10px] border-t border-ownlayer-border pt-[14px] [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&>div]:text-xs [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:[overflow-wrap:anywhere] [&_dd]:text-right">
                          <div>
                            <dt>Branch</dt>
                            <dd className="mono">{pullRequest.head_branch}</dd>
                          </div>
                          <div>
                            <dt>Current commit</dt>
                            <dd className="mono">{pullRequest.head_commit_sha}</dd>
                          </div>
                          <div>
                            <dt>Updated</dt>
                            <dd>
                              <time dateTime={pullRequest.updated_at}>
                                {new Date(pullRequest.updated_at).toLocaleString()}
                              </time>
                            </dd>
                          </div>
                        </dl>
                      </>
                    )}
                    {stage === "configuration_proposed" && (
                      <button
                        className="primary-button"
                        disabled={
                          busy || !pullRequest?.merged || !pullRequest.current_proposal_revision || !canManage
                        }
                        onClick={() => void acceptConfiguration()}
                      >
                        Accept merged configuration
                      </button>
                    )}
                  </div>
                )}
              </section>
              {deliveryStep && (
                <section
                  id="hosting-delivery-status"
                  className="panel settings-panel m-0 scroll-mt-6"
                  aria-labelledby="delivery-title"
                >
                  <header className="panel-heading">
                    <div>
                      <div className="eyebrow">STEP 5 / DELIVERY</div>
                      <h2 id="delivery-title">Configure GitHub environments</h2>
                      <p>
                        After the configuration pull request is merged, Ownlayer configures development and
                        production environments. Production delivery requires at least one reviewer.
                      </p>
                    </div>
                  </header>
                  {deliveryConfigured ? (
                    <>
                      <p className="tag">GitHub delivery environments configured</p>
                      <dl className="mt-[14px] grid gap-[10px] border-t border-ownlayer-border pt-[14px] [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&>div]:text-xs [&_dt]:text-ownlayer-muted [&_dd]:m-0 [&_dd]:[overflow-wrap:anywhere] [&_dd]:text-right">
                        <div>
                          <dt>Development server preparation</dt>
                          <dd>
                            {onboarding?.development_server_configuration_status?.replaceAll("_", " ") ??
                              "Not reported"}
                          </dd>
                        </div>
                        <div>
                          <dt>Production server preparation</dt>
                          <dd>
                            {onboarding?.production_server_configuration_status?.replaceAll("_", " ") ??
                              "Not reported"}
                          </dd>
                        </div>
                        {onboarding?.development_server_configuration_operation_id && (
                          <div>
                            <dt>Development operation</dt>
                            <dd className="mono">
                              {onboarding.development_server_configuration_operation_id}
                            </dd>
                          </div>
                        )}
                        {onboarding?.production_server_configuration_operation_id && (
                          <div>
                            <dt>Production operation</dt>
                            <dd className="mono">
                              {onboarding.production_server_configuration_operation_id}
                            </dd>
                          </div>
                        )}
                      </dl>
                    </>
                  ) : (
                    <form
                      className="request-form"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void setupDelivery();
                      }}
                    >
                      <label>
                        Production GitHub reviewer account IDs
                        <input
                          required
                          value={reviewerIds}
                          onChange={(event) => setReviewerIds(event.target.value)}
                          placeholder="12345678, 87654321"
                        />
                      </label>
                      <span className="field-hint">
                        Enter GitHub numeric account IDs separated by commas. Reviewer lookup is not available
                        in the here.
                      </span>
                      <button
                        className="primary-button"
                        disabled={busy || !canManage || stage !== "configuration_accepted"}
                      >
                        {busy ? "Configuring…" : "Configure delivery environments"}
                      </button>
                    </form>
                  )}
                </section>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
