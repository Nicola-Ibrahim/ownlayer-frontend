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
import {
  getProjectOnboarding,
  getSourcePreparation,
  type ProjectOnboarding,
  type SourcePreparation,
} from "@/lib/api/repositories";
import { listProjectServices } from "@/lib/api/services";
import type { ProjectService } from "@/lib/api/services";
import { useWorkspace } from "@/providers/workspace-provider";
import styles from "./hosting-setup.module.css";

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
      const [onboardingResult, blueprintResult, serviceResult, serverResult] = await Promise.allSettled([
        getProjectOnboarding(projectId, signal),
        listHostingBlueprints(projectId, signal),
        listProjectServices(projectId, signal),
        listCustomerServers(organizationId, signal),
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
  const blueprintSelectionStep = stage === "draft" ? showBlueprint : stage === "blueprint_selected";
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

  return (
    <div className="content-wrap">
      <header className={`page-heading ${styles.hostingHeading}`}>
        <div>
          <h1>{blueprintSelectionStep ? "Select hosting blueprint" : "Hosting setup"}</h1>
          <p>
            {blueprintSelectionStep
              ? "Assign a service and two distinct verified customer servers to persistent environments."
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
      <nav className={styles.stepper} aria-label="Hosting setup steps">
        <ol>
          {steps.map((step, index) => (
            <li
              key={step.id}
              className={
                step.complete ? styles.stepComplete : index === activeStepIndex ? styles.stepActive : ""
              }
            >
              <a
                href={`#hosting-step-${step.id}`}
                aria-current={index === activeStepIndex ? "step" : undefined}
              >
                <span className={styles.stepNumber}>{step.complete ? "✓" : index + 1}</span>
                <span>{step.label}</span>
                <small>
                  {step.complete ? "Complete" : index === activeStepIndex ? "In progress" : "Up next"}
                </small>
              </a>
            </li>
          ))}
        </ol>
      </nav>
      {stage === "draft" && !showBlueprint ? (
        <div className={styles.preflightLayout}>
          <section className={`panel ${styles.preflightCard}`} aria-labelledby="preflight-heading">
            <h2 id="preflight-heading">Start with your source</h2>
            <p>Connect an authorized repository, inspect the source and configure a deployable service.</p>
            <ol className={styles.preflightSteps}>
              <li>
                <div>
                  <h3>1. Connect source control</h3>
                  <p>Choose an existing repository through the GitHub App.</p>
                </div>
                <Link className="primary-button" href={`/dashboard/projects/${projectId}/integrations`}>
                  Connect GitHub
                </Link>
              </li>
              <li>
                <div>
                  <h3>2. Configure a service</h3>
                  <p>Review the source inspection and register its runtime.</p>
                </div>
                <Link className="secondary-button" href={`/dashboard/projects/${projectId}/services`}>
                  Open services
                </Link>
              </li>
              <li>
                <div>
                  <h3>3. Verify your servers</h3>
                  <p>Register and verify separate development and production VPS.</p>
                </div>
                <Link className="secondary-button" href={`/dashboard/projects/${projectId}/infrastructure`}>
                  Infrastructure
                </Link>
              </li>
            </ol>
            <div className={styles.preflightNotice}>
              <strong>Before hosting setup</strong>
              <p>A completed source inspection, service and two verified customer servers are required.</p>
            </div>
            <button className="primary-button" type="button" onClick={() => setShowBlueprint(true)}>
              Continue to blueprint
            </button>
          </section>
          <aside className={`panel ${styles.projectContext}`} aria-labelledby="project-context-heading">
            <h2 id="project-context-heading">Project context</h2>
            <p>Ownlayer prepares infrastructure you already control.</p>
            <dl>
              <div>
                <dt>Project</dt>
                <dd>{project?.name ?? "Project"}</dd>
              </div>
              <div>
                <dt>Hosting</dt>
                <dd>{servers.find((server) => server.status === "verified")?.name ?? "Customer VPS"}</dd>
              </div>
              <div>
                <dt>Delivery</dt>
                <dd>{services.length ? "GitHub Actions" : "Not configured"}</dd>
              </div>
              <div>
                <dt>Configuration</dt>
                <dd>Not reviewed</dd>
              </div>
            </dl>
          </aside>
        </div>
      ) : (
        <>
          {(stage !== "draft" || showBlueprint) && (
            <div className={styles.blueprintLayout}>
              <section
                id="hosting-step-architecture"
                className={`panel settings-panel ${styles.stepPanel}`}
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
                <form className={`request-form ${styles.blueprintForm}`} onSubmit={selectBlueprint}>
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
                  <label id="hosting-step-source">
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
                  <div className={styles.blueprintActions}>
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
              <aside className={styles.blueprintSummary}>
                <section className={`panel ${styles.prerequisiteCard}`}>
                  <h2>Prerequisites</h2>
                  <ul>
                    <li>
                      <span>{sourceReady ? "✓" : "•"}</span>
                      <div>
                        <strong>Source inspection</strong>
                        <small>{sourceReady ? "Verified revision" : "Required"}</small>
                      </div>
                    </li>
                    <li>
                      <span>{serviceId ? "✓" : "•"}</span>
                      <div>
                        <strong>Service</strong>
                        <small>{selectedService?.specification.service_name ?? "Choose a service"}</small>
                      </div>
                    </li>
                    <li>
                      <span>{developmentEnvironmentId && productionEnvironmentId ? "✓" : "•"}</span>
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
                      <span>{verifiedServers.length >= 2 ? "✓" : "•"}</span>
                      <div>
                        <strong>Servers</strong>
                        <small>{verifiedServers.length} of 2 verified targets</small>
                      </div>
                    </li>
                  </ul>
                </section>
                <section className={styles.infrastructureNote}>
                  <strong>Your infrastructure</strong>
                  <p>No purchase is required. The selected servers remain yours.</p>
                </section>
              </aside>
            </div>
          )}
          {stage !== "draft" && (
            <>
              <section
                id="hosting-step-launch"
                className={`panel settings-panel ${styles.stepPanel}`}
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
                        <dl className={styles.reviewFacts}>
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
              <section
                id="hosting-delivery-status"
                className={`panel settings-panel ${styles.stepPanel}`}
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
                    <dl className={styles.reviewFacts}>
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
                          <dd className="mono">{onboarding.development_server_configuration_operation_id}</dd>
                        </div>
                      )}
                      {onboarding?.production_server_configuration_operation_id && (
                        <div>
                          <dt>Production operation</dt>
                          <dd className="mono">{onboarding.production_server_configuration_operation_id}</dd>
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
            </>
          )}
        </>
      )}
    </div>
  );
}
