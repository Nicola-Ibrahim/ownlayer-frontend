import { expect, test } from "@playwright/test";

const organizationId = "3ba52ee4-60c4-48b0-98bb-b8ac9fe6d0f0";
const projectId = "8f99a1ef-514b-4e16-9fbe-55bb7339a5d1";
const userId = "7bdd578f-a1c8-4ed2-83d1-3a4b62219bde";

test("service configuration does not infer project permissions from organization ownership", async ({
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
  let memberListRequests = 0;
  let serviceMutations = 0;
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
    else if (path === `/api/v1/projects/${projectId}/repositories`)
      body = [
        {
          id: "458f49c0-59ed-4274-8e36-0990fe27176d",
          project_id: projectId,
          connector_id: "8cb72071-6540-4163-92c7-62c93fb8ba00",
          provider_repository_id: "repo-1",
          slug: "example/customer-app",
          web_url: "https://github.com/example/customer-app",
          default_branch: "main",
          provider: "github",
          connected: true,
        },
      ];
    else if (path === `/api/v1/projects/${projectId}/services` && request.method() === "GET") body = [];
    else if (path === `/api/v1/projects/${projectId}/services` && request.method() === "POST") {
      serviceMutations += 1;
      body = {};
    } else {
      await route.fulfill({ status: 404, contentType: "application/json", body: '{"detail":"Not found"}' });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });

  await page.goto(`/dashboard/projects/${projectId}/services`);
  await expect(page.getByRole("heading", { name: "Services", exact: true })).toBeVisible();
  await page.goto(`/dashboard/projects/${projectId}/services/configure`);
  await expect(
    page.getByText("A project administrator or repository editor can configure a service."),
  ).toBeVisible();
  await expect(page.getByLabel("Service name")).toHaveCount(0);
  expect(memberListRequests).toBe(0);
  expect(serviceMutations).toBe(0);
});
