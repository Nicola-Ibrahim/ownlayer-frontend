import { expect, test } from "@playwright/test";

const project = {
  project_id: "8f99a1ef-514b-4e16-9fbe-55bb7339a5d1",
  organization_id: "3ba52ee4-60c4-48b0-98bb-b8ac9fe6d0f0",
  name: "Fixture Project",
  environments: [
    {
      id: "local",
      name: "Local",
      lifetime: "ephemeral",
      maximum_lifetime_seconds: 3600,
      customer_server_id: null,
      domain: null,
    },
  ],
};
const secondProject = {
  project_id: "39d4b8c2-f9d4-47f4-a330-a3436b03aaf3",
  organization_id: project.organization_id,
  name: "Second Fixture Project",
  environments: [
    {
      id: "staging",
      name: "Staging",
      lifetime: "persistent",
      maximum_lifetime_seconds: null,
      customer_server_id: null,
      domain: null,
    },
  ],
};
const envelope = {
  csrf_token: "test-csrf-token",
  principal: {
    user_id: "7bdd578f-a1c8-4ed2-83d1-3a4b62219bde",
    session_id: "e6a979c5-398c-41d4-8e36-9a9fc91ca7d1",
  },
};

test("landing to sign-in keeps the dark form styling", async ({ page }) => {
  await page.goto("/");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("link", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to Ownlayer" })).toBeVisible();
  await expect(page.locator("[aria-labelledby='login-title']")).toHaveCSS(
    "background-color",
    "rgb(42, 48, 56)",
  );
  const username = page.getByLabel("Username");
  await expect
    .poll(() => username.evaluate((input) => input.getBoundingClientRect().width))
    .toBeLessThanOrEqual(310);
  await username.focus();
  await expect(username).toHaveCSS("outline-color", "rgb(139, 167, 250)");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await username.focus();
  await expect(username).toHaveCSS("outline-color", "rgb(52, 93, 199)");
});

test("login remains usable during backend outage and reports rejected credentials", async ({ page }) => {
  await page.route("**/api/v1/me/browser", (route) =>
    route.fulfill({ status: 401, contentType: "application/json", body: '{"detail":"Not signed in"}' }),
  );
  await page.route("**/api/v1/auth/login", (route) =>
    route.fulfill({
      status: 401,
      contentType: "application/json",
      body: '{"detail":"Invalid username or password"}',
    }),
  );

  await page.goto("/login");
  await page.getByLabel("Username").fill("demo-user");
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: /Sign in/ }).click();

  await expect(page.getByText("Invalid username or password", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Password")).toHaveValue("");
  await expect(page.getByRole("link", { name: "Accept invitation" })).toHaveAttribute(
    "href",
    "/accept-invitation",
  );
});

test("successful login loads the authorized project directory", async ({ page }) => {
  let authenticated = false;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname === "/api/v1/me/browser" && !authenticated) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: '{"detail":"Not signed in"}',
      });
      return;
    }
    if (pathname === "/api/v1/me/browser" || pathname === "/api/v1/me/browser/csrf") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(envelope) });
      return;
    }
    if (pathname === "/api/v1/auth/login") {
      authenticated = true;
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(envelope) });
      return;
    }
    if (pathname === "/api/v1/projects") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([project]) });
      return;
    }
    if (pathname === "/api/v1/me/profile") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          user_id: envelope.principal.user_id,
          username: "test-user",
          display_name: null,
        }),
      });
      return;
    }
    if (pathname === "/api/v1/organizations") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            organization_id: project.organization_id,
            name: "Test Engineering",
            role: "owner",
            max_projects: null,
            max_members: null,
          },
        ]),
      });
      return;
    }
    await route.fulfill({ status: 404, contentType: "application/json", body: '{"detail":"Not found"}' });
  });

  await page.goto("/login");
  await page.getByLabel("Username").fill("test-user");
  await page.getByLabel("Password").fill("fixture-password");
  await page.getByRole("button", { name: /Sign in/ }).click();

  await expect(page).toHaveURL(/\/dashboard\/projects$/);
  await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Fixture Project" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search projects" }).fill("missing");
  await expect(page.getByRole("heading", { name: "Fixture Project" })).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Search projects" }).fill("Fixture");
  await expect(page.getByRole("heading", { name: "Fixture Project" })).toBeVisible();
  await page.getByRole("button", { name: "Create project" }).click();
  await page.getByLabel("Organization for new project").selectOption(project.organization_id);
  await page.getByRole("button", { name: "Continue" }).click();
  const projectName = page.getByLabel("Project name");
  await expect(projectName).toBeVisible();
  await expect
    .poll(() => projectName.evaluate((input) => input.getBoundingClientRect().width))
    .toBeLessThanOrEqual(310);
  await expect(page.getByRole("button", { name: "Create project" })).toHaveCSS("width", "280px");
  await expect(page.getByRole("button", { name: "Back" })).toHaveCSS("width", "190px");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("button", { name: "Close project form" })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
});

test("project switching updates the active project from the authorized project list", async ({ page }) => {
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname === "/api/v1/me/browser" || pathname === "/api/v1/me/browser/csrf") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(envelope),
      });
      return;
    }
    if (pathname === "/api/v1/projects") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([project, secondProject]),
      });
      return;
    }
    if (pathname === "/api/v1/me/profile") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          user_id: envelope.principal.user_id,
          username: "test-user",
          display_name: null,
        }),
      });
      return;
    }
    if (pathname === "/api/v1/organizations") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            organization_id: project.organization_id,
            name: "Test Engineering",
            role: "owner",
            max_projects: null,
            max_members: null,
          },
        ]),
      });
      return;
    }
    if (pathname === `/api/v1/projects/${project.project_id}`) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(project),
      });
      return;
    }
    if (pathname === `/api/v1/projects/${secondProject.project_id}`) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(secondProject),
      });
      return;
    }
    if (pathname.endsWith("/members")) {
      await route.fulfill({ status: 403, contentType: "application/json", body: '{"detail":"Forbidden"}' });
      return;
    }
    await route.fulfill({ status: 404, contentType: "application/json", body: '{"detail":"Not found"}' });
  });

  await page.goto("/dashboard/projects");
  await page.locator(`[href="/dashboard/projects/${project.project_id}"]`).last().click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/projects/${project.project_id}$`));
  await expect(page.getByRole("heading", { name: project.name, exact: true })).toBeVisible();
  const switcher = page.getByLabel("Switch project");
  await expect(switcher).toHaveValue(project.project_id);
  await switcher.selectOption(secondProject.project_id);
  await expect(switcher).toHaveValue(secondProject.project_id);
  await expect(page.locator(".user-copy").getByText("test-user", { exact: true })).toBeVisible();
  await expect(page.locator(".user-copy").getByText("My account", { exact: true })).toBeVisible();
});

test("organization and project setup reaches official GitHub authorization", async ({ page }) => {
  const createdOrganization = {
    organization_id: project.organization_id,
    name: "New Organization",
    role: "owner",
  };
  const createdProject = { ...project, name: "New Project" };
  let organizationCreated = false;
  let projectCreated = false;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname === "/api/v1/me/browser" || pathname === "/api/v1/me/browser/csrf") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(envelope) });
    } else if (pathname === "/api/v1/me/profile") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          user_id: envelope.principal.user_id,
          username: "test-user",
          display_name: null,
        }),
      });
    } else if (pathname === "/api/v1/projects") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(projectCreated ? [createdProject] : []),
      });
    } else if (pathname === "/api/v1/organizations" && request.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(organizationCreated ? [createdOrganization] : []),
      });
    } else if (pathname === "/api/v1/organizations" && request.method() === "POST") {
      organizationCreated = true;
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify(createdOrganization),
      });
    } else if (
      pathname === `/api/v1/organizations/${project.organization_id}/projects` &&
      request.method() === "POST"
    ) {
      projectCreated = true;
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify(createdProject),
      });
    } else if (pathname === `/api/v1/projects/${project.project_id}/members`) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          { user_id: envelope.principal.user_id, username: "test-user", role: "admin", is_active: true },
        ]),
      });
    } else if (pathname === `/api/v1/projects/${project.project_id}`) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(createdProject),
      });
    } else if (pathname === `/api/v1/projects/${project.project_id}/connectors`) {
      await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    } else if (pathname === `/api/v1/projects/${project.project_id}/repositories`) {
      await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    } else if (pathname === `/api/v1/projects/${project.project_id}/connectors/github/authorization`) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          authorization_url: "https://github.com/apps/ownlayer/installations/new?state=opaque",
        }),
      });
    } else {
      await route.fulfill({ status: 404, contentType: "application/json", body: '{"detail":"Not found"}' });
    }
  });

  await page.goto("/dashboard/projects");
  await page.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("combobox", { name: "Organization for new project" }).selectOption("new");
  await page.getByLabel("Organization name").fill("New Organization");
  await page.getByRole("button", { name: "Create organization" }).click();
  await expect(page.getByRole("heading", { name: "Create a project" })).toBeVisible();
  await page.getByLabel("Project name").fill("New Project");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/projects/${project.project_id}$`));
  await page.getByRole("link", { name: "Source control", exact: true }).click();
  await page.getByRole("button", { name: "Connect GitHub" }).click();
  await expect(page).toHaveURL("https://github.com/apps/ownlayer/installations/new?state=opaque");
});

test("GitHub repositories can be discovered, searched and associated with a project", async ({ page }) => {
  const connectorId = "d5de437d-d85a-4510-9d65-3816cd4ebac8";
  const repositoryId = "458f49c0-59ed-4274-8e36-0990fe27176d";
  const providerRepositoryId = "github:owner/private-app";
  const connector = {
    id: connectorId,
    project_id: project.project_id,
    provider: "github",
    account: "ownlayer-demo",
    connected_by: envelope.principal.user_id,
    connected_at: "2026-01-15T12:00:00Z",
    connected: true,
  };
  let associated = false;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname === "/api/v1/me/browser" || pathname === "/api/v1/me/browser/csrf") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(envelope) });
    } else if (pathname === "/api/v1/me/profile") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          user_id: envelope.principal.user_id,
          username: "test-user",
          display_name: null,
        }),
      });
    } else if (pathname === "/api/v1/organizations") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            organization_id: project.organization_id,
            name: "Test Organization",
            role: "owner",
            max_projects: null,
            max_members: null,
          },
        ]),
      });
    } else if (pathname === "/api/v1/projects") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([project]) });
    } else if (pathname === `/api/v1/projects/${project.project_id}/members`) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          { user_id: envelope.principal.user_id, username: "test-user", role: "admin", is_active: true },
        ]),
      });
    } else if (pathname === `/api/v1/projects/${project.project_id}`) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(project) });
    } else if (pathname === `/api/v1/projects/${project.project_id}/connectors`) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([connector]),
      });
    } else if (
      pathname === `/api/v1/projects/${project.project_id}/repositories` &&
      request.method() === "GET"
    ) {
      const repositories = associated
        ? [
            {
              id: repositoryId,
              project_id: project.project_id,
              connector_id: connectorId,
              provider_repository_id: providerRepositoryId,
              slug: "owner/private-app",
              web_url: "https://github.com/owner/private-app",
              default_branch: "main",
              provider: "github",
              connected: true,
            },
          ]
        : [];
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(repositories),
      });
    } else if (
      pathname === `/api/v1/projects/${project.project_id}/connectors/${connectorId}/repositories/available`
    ) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            provider_repository_id: providerRepositoryId,
            slug: "owner/private-app",
            web_url: "https://github.com/owner/private-app",
            default_branch: "main",
            private: true,
          },
        ]),
      });
    } else if (
      pathname === `/api/v1/projects/${project.project_id}/repositories` &&
      request.method() === "POST"
    ) {
      expect(request.postDataJSON()).toEqual({
        connector_id: connectorId,
        provider_repository_id: providerRepositoryId,
      });
      associated = true;
      await route.fulfill({ status: 201, contentType: "application/json", body: "{}" });
    } else {
      await route.fulfill({ status: 404, contentType: "application/json", body: '{"detail":"Not found"}' });
    }
  });

  await page.goto(`/dashboard/projects/${project.project_id}/integrations`);
  await page.getByRole("button", { name: "Discover repositories" }).click();
  await expect(page.getByText("owner/private-app", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Connect repository" }).click();
  await expect(
    page.getByRole("status").getByText("owner/private-app connected to this project."),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Connected project repositories" })).toBeVisible();
  await expect(page.getByRole("link", { name: "View connected repositories" })).toBeVisible();
});
