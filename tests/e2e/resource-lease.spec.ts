import { expect, test } from "@playwright/test";

const projectId = "8f99a1ef-514b-4e16-9fbe-55bb7339a5d1";
const resourceId = "d02f6b72-591b-4fd7-8fd1-1b693d22d25f";
const project = {
  project_id: projectId,
  name: "Resource Fixture Project",
  configured: true,
  environments: [{ id: "local", name: "Local" }],
};
const principal = {
  user_id: "7bdd578f-a1c8-4ed2-83d1-3a4b62219bde",
  user_name: "resource-admin",
  session_id: "e6a979c5-398c-41d4-8e36-9a9fc91ca7d1",
  project_id: projectId,
  project_name: project.name,
  role: "admin",
  scopes: ["projects:read", "resources:write"],
  memberships: [{ project_id: projectId, project_name: project.name, role: "admin" }],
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
    storage_enforcement: "volume",
  },
  max_lifetime_seconds: 86400,
  requestable: true,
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
  desired_state: "ready",
  status: "ready",
  revision: 3,
  created_at: createdAt,
  expires_at: expiresAt,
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
    else if (pathname === "/api/v1/projects") body = [project];
    else if (pathname === `/api/v1/projects/${projectId}`) body = project;
    else if (pathname === `/api/v1/projects/${projectId}/catalog`) body = { templates: [template] };
    else if (pathname === `/api/v1/projects/${projectId}/resources` && url.searchParams.get("limit") === "25")
      body = { items: [currentResource], next_cursor: null };
    else if (pathname === `/api/v1/resources/${resourceId}/renew` && request.method() === "POST") {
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
  await page.getByRole("button", { name: /Extend/ }).click();
  await page.getByRole("button", { name: "Update lease" }).click();

  await expect(page.getByRole("status").getByText("Resource lease updated.")).toBeVisible();
  expect(renewalBodies[0]?.expected_revision).toBe(resource.revision);
  expect(currentResource.revision).toBe(resource.revision + 1);
  await expect(
    page.getByText(
      new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
        new Date(currentResource.expires_at),
      ),
    ),
  ).toBeVisible();
});
