import { expect, test } from "@playwright/test";

const organizationId = "3ba52ee4-60c4-48b0-98bb-b8ac9fe6d0f0";
const projectId = "8f99a1ef-514b-4e16-9fbe-55bb7339a5d1";
const userId = "7bdd578f-a1c8-4ed2-83d1-3a4b62219bde";
const repositoryId = "458f49c0-59ed-4274-8e36-0990fe27176d";
const project = {
  project_id: projectId,
  organization_id: organizationId,
  name: "Customer App",
  environments: [],
};
const repository = {
  id: repositoryId,
  project_id: projectId,
  connector_id: "8cb72071-6540-4163-92c7-62c93fb8ba00",
  provider_repository_id: "repo-1",
  slug: "example/customer-app",
  web_url: "https://github.com/example/customer-app",
  default_branch: "main",
  provider: "github",
  connected: true,
};

test("service form submits only supported deployment specification fields", async ({ page }) => {
  const envelope = {
    csrf_token: "fixture-token",
    principal: { user_id: userId, session_id: "e6a979c5-398c-41d4-8e36-9a9fc91ca7d1" },
  };
  let created: Record<string, unknown> | null = null;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === "/api/v1/me/browser" || path === "/api/v1/me/browser/csrf") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(envelope) });
    } else if (path === "/api/v1/me/profile") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ user_id: userId, username: "owner", display_name: null }),
      });
    } else if (path === "/api/v1/projects") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([project]) });
    } else if (path === "/api/v1/organizations") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            organization_id: organizationId,
            name: "Customer Org",
            role: "owner",
            max_projects: null,
            max_members: null,
          },
        ]),
      });
    } else if (path === `/api/v1/projects/${projectId}/members`) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([{ user_id: userId, username: "owner", role: "admin", is_active: true }]),
      });
    } else if (path === `/api/v1/projects/${projectId}`) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(project) });
    } else if (path === `/api/v1/projects/${projectId}/repositories`) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([repository]),
      });
    } else if (path === `/api/v1/projects/${projectId}/services` && request.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(created ? [created] : []),
      });
    } else if (path === `/api/v1/projects/${projectId}/services` && request.method() === "POST") {
      const body = request.postDataJSON() as {
        source_repository_id: string;
        specification: Record<string, unknown>;
      };
      expect(body.source_repository_id).toBe(repositoryId);
      expect(body.specification).toMatchObject({
        service_name: "web",
        dockerfile: "Dockerfile",
        build_context: ".",
        port: 8000,
        health_check: { path: "/health", timeout_seconds: 5 },
        resources: { cpu_millis: 500, memory_bytes: 512 * 1024 ** 2 },
        dependencies: [{ kind: "postgres", version: "16" }],
        preview_enabled: true,
        preview_lifetime_hours: 24,
        target_id: null,
      });
      expect(body.specification.environment).toEqual([]);
      created = {
        service_id: "c0e42fae-3900-4b9e-b13f-477881b72e62",
        project_id: projectId,
        source_repository_id: repositoryId,
        configuration_revision: 1,
        specification: body.specification,
        active_releases: [],
      };
      await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify(created) });
    } else {
      await route.fulfill({ status: 404, contentType: "application/json", body: '{"detail":"Not found"}' });
    }
  });

  await page.goto(`/dashboard/projects/${projectId}/services`);
  await page.setViewportSize({ width: 1440, height: 920 });
  await expect(page.getByRole("heading", { name: "Services", exact: true })).toBeVisible();
  await expect(page.getByText("Service and deployment options", { exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Configure service" }).click();
  await expect(page.getByRole("heading", { name: "Configure your service" })).toBeVisible();
  await page.getByText("Service and deployment options").click();
  await page.getByLabel("Service name").fill("web");
  await page.getByLabel("PostgreSQL dependency").selectOption("16");
  await page.getByLabel("Pull request previews").selectOption("24");
  await page.getByRole("button", { name: "Review service settings" }).click();
  await expect(page.getByText("Review service settings", { exact: true })).toBeVisible();
  expect(created).toBeNull();
  await page.getByRole("button", { name: "Save service configuration" }).click();
  await expect(page.getByRole("status").getByText("Service configuration saved.")).toBeVisible();
  await expect(page.locator("output").nth(1)).toHaveText(".");
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page.getByRole("heading", { name: "web", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "web / Runtime configuration" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.getByRole("button", { name: "Switch to dark theme" })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
});
