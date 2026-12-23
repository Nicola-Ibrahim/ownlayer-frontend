import { expect, test } from "@playwright/test";

const projectId = "8f99a1ef-514b-4e16-9fbe-55bb7339a5d1";
const repositoryId = "5b7f95eb-a488-40a4-bf28-6b13ac77373b";
const project = {
  project_id: projectId,
  organization_id: "3ba52ee4-60c4-48b0-98bb-b8ac9fe6d0f0",
  name: "Permissions Project",
  environments: [],
};
const principal = {
  user_id: "7bdd578f-a1c8-4ed2-83d1-3a4b62219bde",
  session_id: "e6a979c5-398c-41d4-8e36-9a9fc91ca7d1",
};
const workflow = {
  id: "build.yml",
  name: "Build",
  path: ".github/workflows/build.yml",
  state: "active",
  html_url: "https://github.com/example/repo/actions/workflows/build.yml",
};

async function openDeliveryWithRole(page: import("@playwright/test").Page, role: "editor" | "viewer") {
  const capabilities = {
    role,
    can_read: true,
    can_dispatch_workflows: role === "editor",
    can_retry_workflows: role === "editor",
    can_cancel_workflows: role === "editor",
  };
  const repository = {
    id: repositoryId,
    project_id: projectId,
    connector_id: "4891b7a4-4f90-4688-9dd7-c4a284f39776",
    provider_repository_id: "provider-repo-1",
    slug: "example/repo",
    web_url: "https://github.com/example/repo",
    default_branch: "main",
    provider: "github",
    capabilities,
  };
  const envelope = { csrf_token: "fixture-token", principal };
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    let body: unknown;
    if (pathname === "/api/v1/me/browser" || pathname === "/api/v1/me/browser/csrf") body = envelope;
    else if (pathname === "/api/v1/me/profile")
      body = { user_id: principal.user_id, username: "developer-user", display_name: null };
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
      body = [{ user_id: principal.user_id, username: "developer-user", role: "developer", is_active: true }];
    else if (pathname === `/api/v1/projects/${projectId}`) body = project;
    else if (pathname === `/api/v1/projects/${projectId}/repositories`) body = [repository];
    else if (pathname.endsWith(`/repositories/${repositoryId}/workflows`)) body = [workflow];
    else if (pathname.endsWith(`/repositories/${repositoryId}/workflow-runs`)) body = [];
    else if (pathname.endsWith(`/repositories/${repositoryId}/provider-deployments`)) body = [];
    else {
      await route.fulfill({ status: 404, contentType: "application/json", body: '{"detail":"Not found"}' });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
  await page.goto(`/dashboard/projects/${projectId}/delivery`);
  await page.getByText("Provider workflows and deployment history").click();
  await page.getByRole("tab", { name: "Workflows" }).click();
  await expect(page.getByText("Build", { exact: true })).toBeVisible();
}

test("repository editors receive workflow dispatch controls from effective capabilities", async ({
  page,
}) => {
  await openDeliveryWithRole(page, "editor");
  await expect(page.getByRole("heading", { name: "Dispatch workflow" })).toBeVisible();
  await expect(page.getByRole("tabpanel", { name: "Workflows" }).getByRole("combobox")).toBeVisible();
});

test("repository viewers can inspect workflows but cannot dispatch them", async ({ page }) => {
  await openDeliveryWithRole(page, "viewer");
  await expect(page.getByText(/Dispatch requires administrator access/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Dispatch workflow" })).toHaveCount(0);
});
