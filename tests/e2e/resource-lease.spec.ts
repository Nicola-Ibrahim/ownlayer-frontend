import { expect, test } from "@playwright/test";

const projectId = "8f99a1ef-514b-4e16-9fbe-55bb7339a5d1";
const resourceId = "d02f6b72-591b-4fd7-8fd1-1b693d22d25f";
const project = {
  project_id: projectId,
  organization_id: "3ba52ee4-60c4-48b0-98bb-b8ac9fe6d0f0",
  name: "Resource Fixture Project",
  environments: [
    {
      id: "local",
      name: "Local",
      lifetime: "ephemeral",
      maximum_lifetime_seconds: 86400,
      customer_server_id: null,
      domain: null,
    },
  ],
};
const principal = {
  user_id: "7bdd578f-a1c8-4ed2-83d1-3a4b62219bde",
  session_id: "e6a979c5-398c-41d4-8e36-9a9fc91ca7d1",
};
const template = {
  template_id: "postgres",
  version: "16",
  target_id: "local-docker",
  size: {
    id: "small",
    cpu_millis: 500,
    memory_bytes: 512 * 1024 * 1024,
    storage_bytes: 1024 ** 3,
    storage_enforcement: "reservation_only",
  },
  max_lifetime_seconds: 86400,
  requestable: true,
  unavailable_reason: null,
};
const catalog = {
  project_id: projectId,
  templates: [template],
  virtual_machines: [],
  message: "Resource options are available for this project.",
};
const createdAt = new Date(Date.now() - 60 * 60 * 1000).toISOString();
const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
const resource = {
  id: resourceId,
  project_id: projectId,
  owner_id: principal.user_id,
  environment_id: "local",
  display_name: "Feature test database",
  template_id: template.template_id,
  target_id: template.target_id,
  size_id: template.size.id,
  desired_state: "running",
  status: "ready",
  revision: 3,
  created_at: createdAt,
  expires_at: expiresAt,
  failure_code: null,
};

test("resource lease renewal updates the resource from the synchronous response", async ({ page }) => {
  const envelope = { csrf_token: "fixture-token", principal };
  let currentResource = resource;
  const renewalBodies: { expected_revision: number; expires_at: string }[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;
    let body: unknown;
    if (pathname === "/api/v1/me/browser" || pathname === "/api/v1/me/browser/csrf") body = envelope;
    else if (pathname === "/api/v1/me/profile")
      body = { user_id: principal.user_id, username: "resource-admin", display_name: null };
    else if (pathname === "/api/v1/organizations")
      body = [
        {
          organization_id: project.organization_id,
          name: "Test Org",
          role: "owner",
          max_projects: null,
          max_members: null,
        },
      ];
    else if (pathname === "/api/v1/projects") body = [project];
    else if (pathname === `/api/v1/projects/${projectId}/members`)
      body = [{ user_id: principal.user_id, username: "resource-admin", role: "admin", is_active: true }];
    else if (pathname === `/api/v1/projects/${projectId}`) body = project;
    else if (pathname === `/api/v1/projects/${projectId}/catalog`) body = catalog;
    else if (pathname === `/api/v1/projects/${projectId}/resources` && url.searchParams.get("limit") === "25")
      body = { items: [currentResource], next_cursor: null };
    else if (
      pathname === `/api/v1/projects/${projectId}/resources/${resourceId}` &&
      request.method() === "GET"
    )
      body = currentResource;
    else if (
      pathname === `/api/v1/projects/${projectId}/resources/${resourceId}/renew` &&
      request.method() === "POST"
    ) {
      const renewalBody = request.postDataJSON() as { expected_revision: number; expires_at: string };
      renewalBodies.push(renewalBody);
      currentResource = {
        ...currentResource,
        revision: currentResource.revision + 1,
        expires_at: renewalBody.expires_at,
      };
      body = currentResource;
    } else {
      await route.fulfill({ status: 404, contentType: "application/json", body: '{"detail":"Not found"}' });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });

  await page.goto(`/dashboard/projects/${projectId}/resources`);
  const readyState = page.locator(".status-ready").first();
  await expect(readyState).toHaveCSS("color", "rgb(87, 201, 155)");
  await expect(readyState).toHaveCSS("background-color", "rgb(40, 69, 56)");
  await expect(readyState).toContainText("✓ Ready");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(readyState).toHaveCSS("color", "rgb(8, 121, 82)");
  await expect(readyState).toHaveCSS("background-color", "rgb(215, 234, 227)");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await page.getByRole("link", { name: "View resource" }).click();
  await page.getByRole("button", { name: /Extend/ }).click();
  await page.getByRole("button", { name: "Update lease" }).click();

  await expect(page.getByRole("status").getByText("Resource lease updated.")).toBeVisible();
  expect(renewalBodies[0]?.expected_revision).toBe(resource.revision);
  expect(currentResource.revision).toBe(resource.revision + 1);
  await expect(
    page
      .getByText(
        new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
          new Date(currentResource.expires_at),
        ),
      )
      .first(),
  ).toBeVisible();
});

test("resource requests follow the project-scoped operation status and event routes", async ({ page }) => {
  const envelope = { csrf_token: "fixture-token", principal };
  const operationId = "82df02cb-8d66-4a43-92a6-8a22a8d7f56a";
  let currentResource: typeof resource | null = null;
  let operationReads = 0;
  let eventRouteRequests = 0;
  let projectCreated = false;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;
    let body: unknown;
    let status = 200;
    if (pathname === "/api/v1/me/browser" || pathname === "/api/v1/me/browser/csrf") body = envelope;
    else if (pathname === "/api/v1/me/profile")
      body = { user_id: principal.user_id, username: "resource-admin", display_name: null };
    else if (pathname === "/api/v1/organizations")
      body = [
        {
          organization_id: project.organization_id,
          name: "Test Org",
          role: "owner",
          max_projects: null,
          max_members: null,
        },
      ];
    else if (pathname === "/api/v1/projects") body = projectCreated ? [project] : [];
    else if (
      pathname === `/api/v1/organizations/${project.organization_id}/projects` &&
      request.method() === "POST"
    ) {
      expect(request.postDataJSON()).toEqual({ name: project.name });
      projectCreated = true;
      status = 201;
      body = project;
    } else if (pathname === `/api/v1/projects/${projectId}/members`)
      body = [{ user_id: principal.user_id, username: "resource-admin", role: "admin", is_active: true }];
    else if (pathname === `/api/v1/projects/${projectId}`) body = project;
    else if (pathname === `/api/v1/projects/${projectId}/catalog`) body = catalog;
    else if (pathname === `/api/v1/projects/${projectId}/resources` && request.method() === "GET")
      body = { items: currentResource ? [currentResource] : [], next_cursor: null };
    else if (pathname === `/api/v1/projects/${projectId}/resources` && request.method() === "POST") {
      currentResource = { ...resource, status: "pending", desired_state: "running" };
      status = 202;
      body = {
        status: "pending",
        status_url: `/api/v1/projects/${projectId}/resource-operations/${operationId}`,
        events_url: `/api/v1/projects/${projectId}/resource-operations/${operationId}/events`,
        resource_id: resourceId,
        operation_id: operationId,
        replayed: false,
      };
    } else if (pathname === `/api/v1/projects/${projectId}/resource-operations/${operationId}`) {
      operationReads += 1;
      body = {
        id: operationId,
        resource_id: resourceId,
        action: "provision",
        status: "pending",
        attempts: 1,
        next_attempt_at: new Date().toISOString(),
      };
    } else if (pathname === `/api/v1/projects/${projectId}/resource-operations/${operationId}/events`) {
      eventRouteRequests += 1;
      status = 404;
      body = { detail: "Not found" };
    } else {
      status = 404;
      body = { detail: "Not found" };
    }
    await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  });

  await page.goto("/dashboard/projects/new");
  await page.getByLabel("Project name").fill(project.name);
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/projects/${projectId}/integrations$`));
  await page.getByRole("link", { name: "Temporary resources" }).click();
  await expect(page.getByRole("heading", { name: "Request a database" })).toBeVisible();
  await page.getByLabel("Resource name").fill("API test database");
  await page.getByRole("button", { name: "Request database" }).click();
  await expect(page.getByText(/Operation provision · pending/)).toBeVisible();
  const pendingState = page.locator(".status-pending").first();
  await expect(pendingState).toHaveCSS("color", "rgb(180, 190, 201)");
  expect(operationReads).toBeGreaterThan(0);
  expect(eventRouteRequests).toBeGreaterThan(0);
});
