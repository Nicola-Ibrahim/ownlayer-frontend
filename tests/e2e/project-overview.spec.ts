import { expect, test } from "@playwright/test";
import type { Project } from "@/lib/api/contracts";

const organizationId = "3ba52ee4-60c4-48b0-98bb-b8ac9fe6d0f0";
const projectId = "8f99a1ef-514b-4e16-9fbe-55bb7339a5d1";
const repositoryId = "458f49c0-59ed-4274-8e36-0990fe27176d";
const userId = "7bdd578f-a1c8-4ed2-83d1-3a4b62219bde";

test("project overview shows backend environments, infrastructure, releases and live deployment states", async ({
  page,
}) => {
  const project: Project = {
    project_id: projectId,
    organization_id: organizationId,
    name: "Customer App",
    environments: [
      {
        id: "development-id",
        name: "development",
        lifetime: "persistent",
        maximum_lifetime_seconds: null,
        customer_server_id: "server-id",
        domain: "dev.example.com",
      },
      {
        id: "production-id",
        name: "production",
        lifetime: "persistent",
        maximum_lifetime_seconds: null,
        customer_server_id: null,
        domain: "app.example.com",
      },
    ],
  };
  const repository = {
    id: repositoryId,
    project_id: projectId,
    connector_id: "8cb72071-6540-4163-92c7-62c93fb8ba00",
    provider_repository_id: "github:customer-dev/customer-app",
    slug: "customer-dev/customer-app",
    web_url: "https://github.com/customer-dev/customer-app",
    default_branch: "main",
    provider: "github",
    connected: true,
  };
  const service = {
    service_id: "service-id",
    project_id: projectId,
    source_repository_id: repositoryId,
    configuration_revision: 3,
    specification: {
      service_name: "web",
      dockerfile: "Dockerfile",
      build_context: ".",
      port: 8000,
      health_check: { path: "/health", timeout_seconds: 5 },
      resources: { cpu_millis: 500, memory_bytes: 536870912 },
      dependencies: [],
      environment: [],
      preview_enabled: true,
      preview_lifetime_hours: 24,
      target_id: null,
    },
    active_releases: [
      { environment_id: "development-id", deployment_id: "release-id", activated_at: "2026-12-15T10:00:00Z" },
    ],
  };
  const deployment = {
    id: "deployment-id",
    project_id: projectId,
    repository_id: repositoryId,
    environment_id: "development-id",
    build_id: "build-id",
    source_commit_sha: "a".repeat(40),
    status: "deploying",
    generation: 1,
    attempts: 1,
    created_at: "2026-12-15T10:10:00Z",
    started_at: "2026-12-15T10:11:00Z",
    ready_at: null,
    completed_at: null,
    endpoint: null,
    failure_code: null,
  };
  const envelope = {
    csrf_token: "fixture-token",
    principal: { user_id: userId, session_id: "e6a979c5-398c-41d4-8e36-9a9fc91ca7d1" },
  };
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
    } else if (path === `/api/v1/projects/${projectId}/repositories`) {
      await response([repository]);
    } else if (path === `/api/v1/projects/${projectId}/repositories/${repositoryId}/workflow-runs`) {
      await response([]);
    } else if (path === `/api/v1/projects/${projectId}/repositories/${repositoryId}/managed-deployments`) {
      await response([deployment]);
    } else if (path === `/api/v1/projects/${projectId}/resources`) {
      await response({ items: [], next_cursor: null });
    } else if (path === `/api/v1/projects/${projectId}/services`) {
      await response([service]);
    } else if (path === `/api/v1/organizations/${organizationId}/servers`) {
      await response([
        {
          server_id: "server-id",
          organization_id: organizationId,
          name: "Customer VPS",
          hostname: "host.example.com",
          port: 22,
          username: "deploy",
          host_key_fingerprint: "SHA256:fixture",
          status: "verified",
          version: 1,
          created_at: "2026-12-14T10:00:00Z",
          verified_at: "2026-12-14T10:05:00Z",
          inspection: null,
        },
      ]);
    } else if (path === `/api/v1/projects/${projectId}/onboarding`) {
      await response({
        project_id: projectId,
        stage: "configuration_proposed",
        revision: 4,
        source_preparation_id: null,
        source_commit_sha: null,
        blueprint_id: null,
        blueprint_version: null,
        service_id: null,
        development_environment_id: "development-id",
        production_environment_id: "production-id",
        development_server_id: "server-id",
        production_server_id: null,
        development_domain: "dev.example.com",
        production_domain: "app.example.com",
        configuration_pull_request_number: 18,
        configuration_branch: "ownlayer/configuration",
        configuration_pull_request_url: "https://github.com/customer-dev/customer-app/pull/18",
        configuration_head_commit_sha: "a".repeat(40),
        completed_at: null,
        completion_deployment_id: null,
        development_server_configuration_operation_id: null,
        development_server_configuration_status: null,
        production_server_configuration_operation_id: null,
        production_server_configuration_status: null,
      });
    } else {
      await response({ detail: "Not found" }, 404);
    }
  });

  await page.goto(`/dashboard/projects/${projectId}`);
  await page.setViewportSize({ width: 1440, height: 920 });
  await expect(page.locator(".sidebar")).toHaveCSS("background-color", "rgb(37, 42, 50)");
  await expect(page.locator(".topbar")).toHaveCSS("background-color", "rgb(37, 42, 50)");
  const activeNavigationItem = page.locator(".nav-item.active");
  await expect(activeNavigationItem).toBeVisible();
  await expect(activeNavigationItem).toHaveCSS("background-color", "rgb(53, 67, 89)");
  await expect(page.getByRole("region", { name: "Project environments" })).toBeVisible();
  await expect(page.locator(".page-heading h1")).toHaveCSS("color", "rgb(241, 244, 247)");
  await expect(page.getByRole("link", { name: "Active release · web" })).toHaveCSS(
    "color",
    "rgb(241, 244, 247)",
  );
  await expect(page.getByText("Customer VPS · verified")).toBeVisible();
  await expect(page.getByText(/Active release · web/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recent delivery" })).toBeVisible();
  await expect(page.locator(".status-running")).toContainText("deploying");
  await expect(page.getByRole("link", { name: "Configuration PR #18" })).toHaveAttribute(
    "href",
    "https://github.com/customer-dev/customer-app/pull/18",
  );
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator(".sidebar")).toHaveCSS("background-color", "rgb(245, 246, 248)");
  await expect(page.locator(".topbar")).toHaveCSS("background-color", "rgb(245, 246, 248)");
  await expect(page.locator(".page-heading h1")).toHaveCSS("color", "rgb(25, 33, 45)");
  await expect(activeNavigationItem).toHaveCSS("background-color", "rgb(231, 236, 248)");
  await expect(page.getByRole("link", { name: "Active release · web" })).toHaveCSS(
    "color",
    "rgb(25, 33, 45)",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  const menuButton = page.getByRole("button", { name: "Menu" });
  await expect(menuButton).toBeVisible();
  await menuButton.click();
  await expect(page.getByRole("navigation", { name: "Configure" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Source control", exact: true })).toBeVisible();
  await expect(page.locator(".mobile-menu-button")).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("button", { name: "Close navigation", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("navigation", { name: "Configure" })).toBeHidden();
  await expect(page.locator(".mobile-menu-button")).toBeFocused();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("link", { name: "Settings & access", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Project settings" })).toBeVisible();
  await page.getByRole("tab", { name: "Members" }).click();
  await expect(page.getByRole("row", { name: /owner.*admin.*active/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Management disconnection" })).toBeVisible();
  await page.getByRole("tab", { name: "General" }).click();
  await expect(page.getByRole("heading", { name: "Project settings" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Project information" })).toBeVisible();
});
