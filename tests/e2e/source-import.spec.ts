import { expect, test } from "@playwright/test";
import type { Project } from "@/lib/api/contracts";

const organizationId = "3ba52ee4-60c4-48b0-98bb-b8ac9fe6d0f0";
const projectId = "8f99a1ef-514b-4e16-9fbe-55bb7339a5d1";
const userId = "7bdd578f-a1c8-4ed2-83d1-3a4b62219bde";

test("source import does not infer project administration from organization ownership", async ({ page }) => {
  const project: Project = {
    project_id: projectId,
    organization_id: organizationId,
    name: "Customer App",
    environments: [],
  };
  const envelope = {
    csrf_token: "fixture-token",
    principal: { user_id: userId, session_id: "e6a979c5-398c-41d4-8e36-9a9fc91ca7d1" },
  };
  let memberListRequests = 0;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    let body: unknown;
    if (path === "/api/v1/me/browser" || path === "/api/v1/me/browser/csrf") body = envelope;
    else if (path === "/api/v1/me/profile") body = { user_id: userId, username: "owner", display_name: null };
    else if (path === "/api/v1/projects") body = [project];
    else if (path === "/api/v1/organizations")
      body = [
        {
          organization_id: organizationId,
          name: "Customer Org",
          role: "owner",
          max_projects: null,
          max_members: null,
        },
      ];
    else if (path === `/api/v1/projects/${projectId}/members`) {
      memberListRequests += 1;
      body = [{ user_id: userId, username: "owner", role: "admin", is_active: true }];
    } else if (path === `/api/v1/projects/${projectId}`) body = project;
    else if (path === `/api/v1/projects/${projectId}/connectors`)
      body = [
        {
          id: "8cb72071-6540-4163-92c7-62c93fb8ba00",
          project_id: projectId,
          provider: "github",
          account: "customer-dev",
          connected_by: userId,
          connected_at: "2026-12-15T10:00:00Z",
          connected: true,
        },
      ];
    else if (path === `/api/v1/projects/${projectId}/repositories`) body = [];
    else {
      await route.fulfill({ status: 404, contentType: "application/json", body: '{"detail":"Not found"}' });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });

  await page.goto(`/dashboard/projects/${projectId}/integrations`);
  await expect(page.getByRole("heading", { name: "Source control" })).toBeVisible();
  await expect(page.getByText("Only project administrators can publish a source archive.")).toBeVisible();
  await expect(page.getByLabel("Choose ZIP archive")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Discover repositories" })).toHaveCount(0);
  expect(memberListRequests).toBe(0);
});
