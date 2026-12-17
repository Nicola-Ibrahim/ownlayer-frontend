import { expect, test } from "@playwright/test";

const organizationId = "3ba52ee4-60c4-48b0-98bb-b8ac9fe6d0f0";
const projectId = "8f99a1ef-514b-4e16-9fbe-55bb7339a5d1";
const userId = "7bdd578f-a1c8-4ed2-83d1-3a4b62219bde";
const repositoryId = "repo-123";
const serviceId = "service-123";
const preparationId = "prep-123";

test("hosting setup exposes backend stages and gates configuration on verified prerequisites", async ({
  page,
}) => {
  const project = {
    project_id: projectId,
    organization_id: organizationId,
    name: "Customer App",
    environments: [],
  };
  const envelope = {
    csrf_token: "fixture-token",
    principal: { user_id: userId, session_id: "e6a979c5-398c-41d4-8e36-9a9fc91ca7d1" },
  };
  let onboardingStage = "draft";

  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const response = (body: unknown, status = 200) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "/api/v1/me/browser" || path === "/api/v1/me/browser/csrf") {
      await response(envelope);
    } else if (path === "/api/v1/me/profile") {
      await response({ user_id: userId, username: "owner", display_name: null });
    } else if (path === "/api/v1/projects") {
      await response([project]);
    } else if (path === "/api/v1/organizations") {
      await response([
        {
          organization_id: organizationId,
          name: "Customer Org",
          role: "owner",
          max_projects: null,
          max_members: null,
        },
      ]);
    } else if (path === `/api/v1/projects/${projectId}/members`) {
      await response([{ user_id: userId, username: "owner", role: "admin", is_active: true }]);
    } else if (path === `/api/v1/projects/${projectId}`) {
      await response(project);
    } else if (path === `/api/v1/projects/${projectId}/onboarding`) {
      await response({
        project_id: projectId,
        stage: onboardingStage,
        revision: 1,
        source_preparation_id: onboardingStage === "delivery_configured" ? preparationId : null,
        source_commit_sha: null,
        blueprint_id: onboardingStage === "delivery_configured" ? "fastapi-vps" : null,
        blueprint_version: onboardingStage === "delivery_configured" ? "1" : null,
        service_id: onboardingStage === "delivery_configured" ? serviceId : null,
        development_environment_id: onboardingStage === "delivery_configured" ? "dev-env" : null,
        production_environment_id: onboardingStage === "delivery_configured" ? "prod-env" : null,
        development_server_id: onboardingStage === "delivery_configured" ? "dev-server" : null,
        production_server_id: onboardingStage === "delivery_configured" ? "prod-server" : null,
        development_domain: onboardingStage === "delivery_configured" ? "dev.example.com" : null,
        production_domain: onboardingStage === "delivery_configured" ? "app.example.com" : null,
        development_server_configuration_operation_id:
          onboardingStage === "delivery_configured" ? "dev-operation" : null,
        development_server_configuration_status: onboardingStage === "delivery_configured" ? "running" : null,
        production_server_configuration_operation_id:
          onboardingStage === "delivery_configured" ? "prod-operation" : null,
        production_server_configuration_status: onboardingStage === "delivery_configured" ? "pending" : null,
      });
    } else if (path === `/api/v1/projects/${projectId}/hosting-blueprints`) {
      await response([
        {
          id: "fastapi-vps",
          version: "1",
          name: "FastAPI on customer VPS",
          description: "Two verified customer-managed servers.",
        },
      ]);
    } else if (path === `/api/v1/projects/${projectId}/services`) {
      await response(
        onboardingStage === "delivery_configured"
          ? [
              {
                service_id: serviceId,
                project_id: projectId,
                source_repository_id: repositoryId,
                configuration_revision: 1,
                specification: {
                  service_name: "customer-api",
                  dockerfile: "Dockerfile",
                  build_context: ".",
                  port: 8000,
                  health_check: { path: "/health", timeout_seconds: 30 },
                  resources: { cpu_millis: 500, memory_bytes: 536870912 },
                  dependencies: [],
                  environment: [],
                  preview_enabled: false,
                  preview_lifetime_hours: null,
                  target_id: null,
                },
                active_releases: [],
              },
            ]
          : [],
      );
    } else if (path === `/api/v1/projects/${projectId}/repositories`) {
      await response(
        onboardingStage === "delivery_configured"
          ? [
              {
                id: repositoryId,
                project_id: projectId,
                connector_id: "connector-1",
                provider_repository_id: "98765",
                slug: "customer-org/customer-api",
                web_url: "https://github.com/customer-org/customer-api",
                default_branch: "main",
                provider: "github",
                connected: true,
              },
            ]
          : [],
      );
    } else if (path === `/api/v1/projects/${projectId}/source-preparations/${preparationId}`) {
      await response({
        preparation_id: preparationId,
        project_id: projectId,
        repository_id: repositoryId,
        requested_ref: "main",
        status: "succeeded",
        generation: 1,
        attempts: 1,
        created_at: "2026-12-17T10:00:00.000Z",
        completed_at: "2026-12-17T10:01:00.000Z",
        failure_code: null,
        inspection: { commit_sha: "abc123", warnings: [] },
        application_module: null,
        dependency_manifest_path: null,
      });
    } else if (path === `/api/v1/projects/${projectId}/onboarding/configuration`) {
      await response({
        project_id: projectId,
        onboarding_revision: 1,
        pull_request_number: 42,
        state: "closed",
        merged: true,
        base_branch: "main",
        head_branch: "ownlayer/configuration",
        head_commit_sha: "abc123",
        expected_head_commit_sha: "abc123",
        current_proposal_revision: true,
        approved_review_count: 1,
        pull_request_url: "https://github.com/customer-org/customer-api/pull/42",
        updated_at: "2026-12-17T10:02:00.000Z",
      });
    } else if (path === `/api/v1/organizations/${organizationId}/servers`) {
      await response([]);
    } else {
      await response({ detail: "Not found" }, 404);
    }
  });

  await page.goto(`/dashboard/projects/${projectId}/hosting`);
  await expect(page.getByRole("heading", { name: "Hosting setup" })).toBeVisible();
  const stepper = page.getByRole("navigation", { name: "Hosting setup steps" });
  await expect(stepper.getByRole("link", { name: /Source/ })).toHaveAttribute("href", "#hosting-step-source");
  const activeStep = stepper.locator("a").filter({ hasText: "Source" });
  await expect(activeStep).toHaveCSS("color", "rgb(112, 225, 181)");
  await expect(stepper.getByRole("link", { name: /Services/ })).toHaveAttribute(
    "href",
    "#hosting-step-services",
  );
  await expect(stepper.getByRole("link", { name: /Infrastructure/ })).toHaveAttribute(
    "href",
    "#hosting-step-infrastructure",
  );
  await expect(stepper.getByRole("link", { name: /Architecture/ })).toHaveAttribute(
    "href",
    "#hosting-step-architecture",
  );
  await expect(stepper.getByRole("link", { name: /Launch/ })).toHaveAttribute("href", "#hosting-step-launch");
  await expect(page.getByRole("heading", { name: "Start with your source" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Project context" })).toBeVisible();
  await page.getByRole("button", { name: "Continue to blueprint" }).click();
  await expect(page.getByRole("button", { name: "Select blueprint" })).toBeDisabled();
  await expect(page.getByText("Choose a service", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Configure" }).getByRole("link", { name: "Services" }),
  ).toHaveAttribute("href", `/dashboard/projects/${projectId}/services`);
  await expect(
    page.getByRole("navigation", { name: "Configure" }).getByRole("link", { name: "Environments" }),
  ).toHaveAttribute("href", `/dashboard/projects/${projectId}/environments`);
  await expect(page.getByRole("link", { name: "Register server" })).toHaveAttribute(
    "href",
    `/dashboard/projects/${projectId}/infrastructure`,
  );

  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(activeStep).toHaveCSS("color", "rgb(8, 121, 82)");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);

  onboardingStage = "blueprint_selected";
  await page.setViewportSize({ width: 1440, height: 920 });
  await page.goto(`/dashboard/projects/${projectId}/hosting`);
  await expect(page.getByRole("heading", { name: "Review architecture" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Customer-owned delivery" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Configuration summary" })).toBeVisible();
  await expect(page.getByText("Review in GitHub before deployment")).toBeVisible();
  await expect(page.getByRole("button", { name: "Create configuration PR" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Configuration pull request" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Application configuration" })).toHaveCount(0);

  onboardingStage = "delivery_configured";
  await page.goto(`/dashboard/projects/${projectId}/hosting`);
  await expect(page.getByRole("heading", { name: "Hosting setup status" })).toBeVisible();
  await expect(page.getByText("Merged revision accepted.")).toBeVisible();
  await expect(page.getByText("Development and production environments configured.")).toBeVisible();
  await expect(page.getByText("Operation in progress.")).toBeVisible();
  await expect(page.getByText("Waiting for preparation status.")).toBeVisible();
  await expect(page.getByText("customer-org/customer-api")).toBeVisible();
  await expect(page.getByText("FastAPI on customer VPS")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open delivery" })).toHaveAttribute(
    "href",
    `/dashboard/projects/${projectId}/delivery`,
  );
  await expect(page.getByRole("link", { name: "Return to overview" })).toHaveAttribute(
    "href",
    `/dashboard/projects/${projectId}`,
  );
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.getByRole("heading", { name: "Hosting setup status" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
});
