import { expect, test } from "@playwright/test";

test("local sample workspace opens the real dashboard without login or backend writes", async ({ page }) => {
  test.setTimeout(60_000);
  const apiRequests: { url: string; method: string }[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/v1/"))
      apiRequests.push({ url: request.url(), method: request.method() });
  });

  await page.goto("/login");
  await expect(page.getByRole("link", { name: "Enter sample workspace" })).toBeVisible();
  apiRequests.length = 0;
  await page.goto("/dashboard/projects/sample-project?sample=1");
  await expect(page.locator(".secure-label")).toHaveText("Admin");
  await expect(page.locator(".secure-label")).toHaveAttribute(
    "title",
    "Read-only sample. Changes are not sent to your backend.",
  );
  await expect(page.getByRole("heading", { name: "Atlas API" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Development" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recent delivery" })).toBeVisible();
  const recentDeliveryRows = page.getByRole("region", { name: "Recent delivery" }).getByRole("listitem");
  await expect(recentDeliveryRows).toHaveCount(2);
  await expect(recentDeliveryRows.nth(0).getByRole("link")).toHaveText("development · deployment");
  await expect(recentDeliveryRows.nth(1).getByRole("link")).toHaveText("Build and test");
  await page.goto("/dashboard/projects?sample=1");
  await expect(page.getByRole("heading", { name: "Projects", exact: true })).toBeVisible();
  await expect(page.getByText("3 projects")).toBeVisible();
  await page.goto("/dashboard/projects/sample-project?sample=1");
  await page.getByRole("link", { name: "Services" }).click();
  await expect(page.getByRole("heading", { name: "Atlas API", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Delivery", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Release · development" })).toBeVisible();
  await expect(page.getByText("Development health check passed")).toBeVisible();
  await page.getByRole("button", { name: "Review production promotion" }).click();
  await expect(page.getByText("Build, workflow and deployment controls")).toBeVisible();
  await page.goto("/dashboard/projects/sample-project/resources?sample=1");
  await expect(page.getByRole("heading", { name: "Temporary resources" })).toBeVisible();
  await expect(page.getByLabel("Resource name")).toHaveValue("");
  await expect(page.getByLabel("Resource name")).toHaveAttribute("placeholder", "e.g. checkout-feature-test");
  await expect(page.getByText("Sample workspace is read only. Requests are disabled.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Request database" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Request database" })).toHaveCSS("width", "208px");
  await expect(page.getByText("✓ Ready", { exact: true })).toHaveCSS("width", "120px");
  await page.getByRole("link", { name: "View resource" }).first().click();
  await expect(page.locator("h1")).toHaveText("atlas-integration-test-db");
  await expect(page.getByRole("heading", { name: "Lease and lifecycle" })).toBeVisible();
  await expect(page.getByText(/Succeeded/).first()).toBeVisible();
  await page.goto("/dashboard/projects/sample-project/hosting?sample=1");
  await expect(page.getByRole("heading", { name: "Hosting setup" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Start with your source" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Project context" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue to blueprint" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Application configuration" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Configuration pull request" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Configure GitHub environments" })).toHaveCount(0);
  await page.goto("/dashboard/projects/sample-project/infrastructure?sample=1");
  await expect(page.getByRole("heading", { name: "Development VPS" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Production VPS" })).toBeVisible();
  await expect(page.getByText(/Pending/).first()).toBeVisible();
  await expect(
    page.getByText("Verify the host fingerprint and prerequisites before runtime configuration."),
  ).toBeVisible();
  await page.getByRole("link", { name: "View verified server" }).first().click();
  await expect(page.getByRole("heading", { name: "Verified customer server" })).toBeVisible();
  await expect(page.getByText("Ubuntu · x86_64")).toBeVisible();
  await page.getByRole("link", { name: "Back to servers" }).click();
  await page.getByRole("link", { name: "Verify server" }).click();
  await expect(page.getByRole("heading", { name: "Verify customer server" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Verify server" })).toBeDisabled();
  await page.goto("/dashboard/projects/sample-project/infrastructure/register?sample=1");
  await expect(page.getByRole("heading", { name: "Register a VPS" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Register server" })).toBeDisabled();
  await page.goto("/dashboard/projects/sample-project/integrations?sample=1");
  await expect(page.getByRole("heading", { name: "GitHub connections" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Connected project repositories" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Import a source archive" })).toBeVisible();
  await page.getByRole("button", { name: "Discover repositories" }).click();
  await expect(page.getByText("studio-north/infra-tooling")).toBeVisible();
  await page.goto("/dashboard/projects/sample-project/repositories?sample=1");
  await expect(page.getByText("2 connected repositories")).toBeVisible();
  await expect(page.getByText("studio-north/atlas-web")).toBeVisible();
  const githubPanel = page
    .locator("aside")
    .filter({ has: page.getByRole("heading", { name: "GitHub App" }) });
  const managementButton = await githubPanel.getByRole("link", { name: "Manage connections" }).boundingBox();
  const importButton = await githubPanel.getByRole("link", { name: "Import local ZIP" }).boundingBox();
  expect(managementButton).not.toBeNull();
  expect(importButton).not.toBeNull();
  expect(importButton!.y).toBeGreaterThan(managementButton!.y);
  await page.getByRole("link", { name: "Inspect source" }).click();
  await expect(page.getByRole("heading", { name: "Inspect connected source" })).toBeVisible();
  await expect(page.getByText("FastAPI")).toBeVisible();
  await expect(page.getByRole("link", { name: "Configure service" })).toBeVisible();
  expect(apiRequests.filter((request) => !["GET", "HEAD"].includes(request.method))).toEqual([]);
});

test("sample previews expose missing hosting approval and resource lifecycle frames", async ({ page }) => {
  await page.goto("/dashboard/projects/sample-project/hosting?sample=1");
  await page.getByRole("button", { name: "Configuration approval" }).click();
  await expect(page.getByRole("heading", { name: "Approve configuration changes" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Proposed files" })).toBeVisible();
  await page.getByRole("button", { name: "Simulate approved merge" }).click();
  await expect(page.getByRole("heading", { name: "Development is verified" })).toBeVisible();
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByText("Sample approval recorded locally. No deployment was sent.")).toBeVisible();

  await page.goto("/dashboard/projects/sample-project/resources?sample=1");
  await expect(page.getByText("provisioning", { exact: true })).toBeVisible();
  await expect(page.getByText("cleanup failed", { exact: true })).toBeVisible();
  await expect(page.getByText("deleting", { exact: true })).toBeVisible();

  await page.goto(
    "/dashboard/projects/sample-project/resources/728f12ca-0000-4000-8000-000000000001?sample=1",
  );
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const confirmation = page.getByRole("alertdialog");
  await expect(confirmation).toBeVisible();
  await expect(confirmation.getByText("This action removes stored data")).toBeVisible();
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(confirmation).not.toBeVisible();
  await page.getByRole("button", { name: /Switch to (light|dark) theme/ }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
});

test("project workflows stay within mobile and tablet widths", async ({ page }) => {
  test.setTimeout(90_000);
  const routes = [
    "/dashboard/projects",
    "/dashboard/projects/new",
    "/setup/workspace",
    "/dashboard/projects/sample-project",
    "/dashboard/projects/sample-project/integrations",
    "/dashboard/projects/sample-project/repositories",
    "/dashboard/projects/sample-project/repositories/11111111-1111-4111-8111-111111111111",
    "/dashboard/projects/sample-project/repositories/22222222-2222-4222-8222-222222222222",
    "/dashboard/projects/sample-project/services",
    "/dashboard/projects/sample-project/services/configure",
    "/dashboard/projects/sample-project/environments",
    "/dashboard/projects/sample-project/hosting",
    "/dashboard/projects/sample-project/delivery",
    "/dashboard/projects/sample-project/infrastructure",
    "/dashboard/projects/sample-project/infrastructure/register",
    "/dashboard/projects/sample-project/infrastructure/sample-server",
    "/dashboard/projects/sample-project/infrastructure/sample-production-server",
    "/dashboard/projects/sample-project/resources",
    "/dashboard/projects/sample-project/resources/728f12ca-0000-4000-8000-000000000001",
    "/dashboard/projects/sample-project/settings",
    "/dashboard/projects/sample-project/settings?tab=members",
    "/dashboard/projects/sample-project/activity",
    "/dashboard/account",
  ];
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  for (const theme of ["dark", "light"] as const) {
    await page.goto("/dashboard/projects/sample-project?sample=1");
    if ((await page.locator("html").getAttribute("data-theme")) !== theme)
      await page
        .getByRole("button", {
          name: theme === "dark" ? "Switch to dark theme" : "Switch to light theme",
        })
        .click();
    for (const width of [390, 768]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of routes) {
        await page.goto(`${route}?sample=1`);
        await expect(page.locator("main").last()).toBeVisible();
        if (width === 390 && route.endsWith("/repositories/11111111-1111-4111-8111-111111111111")) {
          await expect(page.getByText("Step 3 of 3")).toBeVisible();
        }
        await expect
          .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
          .toBe(true);
      }
    }
  }
  expect(pageErrors).toEqual([]);
});

test("mobile workspace navigation follows the full-screen Figma layout and routes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/dashboard/projects/sample-project?sample=1");
  await page.getByRole("button", { name: "Menu" }).click();

  const sidebar = page.locator("#workspace-sidebar");
  await expect(sidebar.getByRole("button", { name: "Close navigation" })).toBeVisible();
  await expect(sidebar.getByText("Project navigation")).toBeVisible();
  await expect(sidebar.getByRole("heading", { name: "Atlas API", exact: true })).toBeVisible();
  const drawer = await sidebar.boundingBox();
  expect(drawer?.width).toBeCloseTo(390, 1);

  await sidebar.getByRole("link", { name: "Delivery & logs" }).click();
  await expect(page).toHaveURL(/\/dashboard\/projects\/sample-project\/delivery$/);
  await expect(sidebar).not.toHaveClass(/navigation-open/);
});

test("desktop navigation panel collapses smoothly and route content transitions", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/dashboard/projects/sample-project?sample=1");
  await expect(page.getByRole("heading", { name: "Atlas API", exact: true })).toBeVisible();

  const sidebar = page.locator("#workspace-sidebar");
  const collapseButton = page.getByRole("button", { name: "Collapse navigation" });
  await expect(collapseButton).toHaveAttribute("aria-expanded", "true");
  await collapseButton.click();
  await expect(page.getByRole("button", { name: "Expand navigation" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(sidebar).toHaveCSS("width", "72px");
  await expect(sidebar.getByRole("link", { name: "Services" })).toBeVisible();

  await page.getByRole("button", { name: "Expand navigation" }).click();
  await expect(sidebar).toHaveCSS("width", "280px");
  await sidebar.getByRole("link", { name: "Services" }).click();
  await expect(page).toHaveURL(/\/services$/, { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Services", exact: true })).toBeVisible();
  await expect(page.locator(".page-transition-shell")).toHaveCSS("animation-name", "page-enter");
});

test("retired demo URLs no longer serve old demo pages", async ({ page }) => {
  for (const route of ["/preview", "/demo"]) {
    await page.goto(route);
    await expect(page.getByText("404")).toBeVisible();
  }
});
