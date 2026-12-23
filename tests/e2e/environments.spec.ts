import { expect, test } from "@playwright/test";
import type { Project } from "@/lib/api/contracts";

const organizationId = "3ba52ee4-60c4-48b0-98bb-b8ac9fe6d0f0";
const projectId = "8f99a1ef-514b-4e16-9fbe-55bb7339a5d1";
const userId = "7bdd578f-a1c8-4ed2-83d1-3a4b62219bde";

test("environments separate persistent targets and temporary previews using backend policy", async ({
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
        customer_server_id: null,
        domain: "dev.example.com",
      },
      {
        id: "production-id",
        name: "production",
        lifetime: "persistent",
        maximum_lifetime_seconds: null,
        customer_server_id: "server-id",
        domain: "app.example.com",
      },
    ],
  };
  const envelope = {
    csrf_token: "fixture-token",
    principal: { user_id: userId, session_id: "e6a979c5-398c-41d4-8e36-9a9fc91ca7d1" },
  };
  const instance = {
    id: "7066480d-f4c1-4f66-9dc6-ed76280de278",
    project_id: projectId,
    definition_id: "8c383da4-146b-41fd-a431-c59799427032",
    owner_id: userId,
    source_repository_id: "3c63c770-b832-4c19-9917-b31f64408c11",
    source_revision: "0123456789abcdef0123456789abcdef01234567",
    build_id: "668f7396-1a4f-4efb-8617-43ce0ae01aa2",
    build_ready: true,
    pull_request_number: 42,
    database_version: null,
    resource_ids: [],
    deployment_ids: [],
    status: "building",
    generation: 1,
    created_at: "2026-12-22T10:00:00Z",
    expires_at: "2026-12-23T10:00:00Z",
    completed_at: null,
    cleanup_requested_at: null,
    failure_code: null,
  };
  const readyInstance = { ...instance, status: "ready", completed_at: "2026-12-22T10:05:00Z" };
  let projectCreated = false;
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
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(projectCreated ? [project] : []),
      });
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
    } else if (path === `/api/v1/organizations/${organizationId}/projects` && request.method() === "POST") {
      expect(request.postDataJSON()).toEqual({ name: "Customer App" });
      projectCreated = true;
      await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify(project) });
    } else if (path === `/api/v1/projects/${projectId}/members`) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([{ user_id: userId, username: "owner", role: "admin", is_active: true }]),
      });
    } else if (path === `/api/v1/projects/${projectId}`) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(project) });
    } else if (path === `/api/v1/projects/${projectId}/environment-instances`) {
      expect(new URL(request.url()).searchParams.get("limit")).toBe("100");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: [instance], next_cursor: null }),
      });
    } else if (path === `/api/v1/projects/${projectId}/environment-instances/${instance.id}/events`) {
      await route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        body: `id: 1\nevent: environment_instance.snapshot\ndata: ${JSON.stringify(readyInstance)}\n\n`,
      });
    } else if (path === `/api/v1/projects/${projectId}/environment-instances/${instance.id}`) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(readyInstance),
      });
    } else if (path === `/api/v1/projects/${projectId}/environments` && request.method() === "POST") {
      expect(request.postDataJSON()).toEqual({
        name: "staging",
        lifetime: "ephemeral",
        maximum_lifetime_seconds: 86400,
      });
      project.environments.push({
        id: "staging-id",
        name: "staging",
        lifetime: "ephemeral",
        maximum_lifetime_seconds: 86400,
        customer_server_id: null,
        domain: null,
      });
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify(project.environments[project.environments.length - 1]),
      });
    } else {
      await route.fulfill({ status: 404, contentType: "application/json", body: '{"detail":"Not found"}' });
    }
  });

  await page.goto("/dashboard/projects/new");
  await page.getByLabel("Project name").fill("Customer App");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/projects/${projectId}/integrations$`), {
    timeout: 15_000,
  });
  await page.getByRole("link", { name: "Environments" }).click();
  await expect(page.getByRole("heading", { name: "Environments" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "PostgreSQL / persistent storage" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Development", exact: true })).toBeVisible();
  await expect(page.getByText("Environment actions")).toHaveCount(0);
  await expect(page.getByText("app.example.com")).toBeVisible();
  await expect(page.getByText("Pull request #42")).toBeVisible();
  await expect(page.getByText("ready", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Settings & access" }).click();
  await page.getByRole("button", { name: "← General settings" }).click();
  await page.getByRole("tab", { name: "Environments" }).click();
  await expect(page.getByRole("tab", { name: "Environments" })).toHaveAttribute("aria-selected", "true");
  await expect(page).toHaveURL(/tab=environments/);
  await page.getByLabel("Environment name").fill("staging");
  await page.getByLabel("Lifetime").selectOption("ephemeral");
  await page.getByRole("button", { name: "Create environment" }).click();
  await expect(page.getByText("staging", { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
});
