import { expect, test } from "@playwright/test";

const project = {
  project_id: "8f99a1ef-514b-4e16-9fbe-55bb7339a5d1",
  name: "Fixture Project",
  owning_team_name: "Test Engineering",
  configured: true,
  environments: [{ id: "local", name: "Local" }],
};
const secondProject = {
  project_id: "39d4b8c2-f9d4-47f4-a330-a3436b03aaf3",
  name: "Second Fixture Project",
  owning_team_name: "Platform Test",
  configured: true,
  environments: [{ id: "staging", name: "Staging" }],
};
const envelope = {
  csrf_token: "test-csrf-token",
  principal: {
    user_id: "7bdd578f-a1c8-4ed2-83d1-3a4b62219bde",
    user_name: "test-user",
    session_id: "e6a979c5-398c-41d4-8e36-9a9fc91ca7d1",
    project_id: project.project_id,
    project_name: project.name,
    role: "admin",
    scopes: ["projects:read"],
    memberships: [{ project_id: project.project_id, project_name: project.name, role: "admin" }],
  },
};

test("landing to sign-in keeps the dark form styling", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.locator(".login-card")).toHaveCSS("background-color", "rgb(21, 24, 29)");
  await expect(page.locator(".brand-mark")).toHaveCSS("width", "30px");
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
  await expect(page.getByRole("link", { name: /Explore the full sample workspace/ })).toHaveAttribute(
    "href",
    "/preview",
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
    await route.fulfill({ status: 404, contentType: "application/json", body: '{"detail":"Not found"}' });
  });

  await page.goto("/login");
  await page.getByLabel("Username").fill("test-user");
  await page.getByLabel("Password").fill("fixture-password");
  await page.getByRole("button", { name: /Sign in/ }).click();

  await expect(page).toHaveURL(/\/dashboard\/projects$/);
  await expect(page.getByRole("heading", { name: "Your projects" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Fixture Project" })).toBeVisible();
});

test("workspace switching updates the active project from the authorized project list", async ({ page }) => {
  const secondEnvelope = {
    ...envelope,
    principal: {
      ...envelope.principal,
      project_id: secondProject.project_id,
      project_name: secondProject.name,
    },
  };
  let activeEnvelope = envelope;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname === "/api/v1/me/browser" || pathname === "/api/v1/me/browser/csrf") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(activeEnvelope),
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
    if (pathname === "/api/v1/auth/project" && request.method() === "POST") {
      const body = request.postDataJSON() as { project_id: string };
      activeEnvelope = body.project_id === secondProject.project_id ? secondEnvelope : envelope;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(activeEnvelope),
      });
      return;
    }
    await route.fulfill({ status: 404, contentType: "application/json", body: '{"detail":"Not found"}' });
  });

  await page.goto("/dashboard/projects");
  const switcher = page.getByLabel("Search and switch project");
  await expect(switcher).toHaveValue(project.name);
  await switcher.fill(secondProject.name);

  await expect(switcher).toHaveValue(secondProject.name);
  await expect(page.locator(".user-copy").getByText(secondProject.name, { exact: true })).toBeVisible();
});
