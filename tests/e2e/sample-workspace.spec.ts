import { expect, test } from "@playwright/test";

test("local sample workspace opens the real dashboard without login or backend writes", async ({ page }) => {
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
  await page.goto("/dashboard/projects?sample=1");
  await expect(page.getByRole("heading", { name: "Projects", exact: true })).toBeVisible();
  await expect(page.getByText("3 projects")).toBeVisible();
  await page.goto("/dashboard/projects/sample-project?sample=1");
  await page.getByRole("link", { name: "Services" }).click();
  await expect(page.getByRole("heading", { name: "atlas-api", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Delivery" }).click();
  await expect(page.getByRole("heading", { name: "Release · development" })).toBeVisible();
  await expect(page.getByText("Development health check passed")).toBeVisible();
  await page.getByRole("button", { name: "Review production promotion" }).click();
  await expect(page.getByText("Build, workflow and deployment controls")).toBeVisible();
  await page.goto("/dashboard/projects/sample-project/resources?sample=1");
  await expect(page.getByRole("heading", { name: "Temporary resources" })).toBeVisible();
  await page.getByRole("link", { name: "View resource" }).click();
  await expect(page.locator("h1")).toHaveText("atlas-integration-test-db");
  await expect(page.getByRole("heading", { name: "Resource lifecycle" })).toBeVisible();
  await expect(page.getByText(/Succeeded/).first()).toBeVisible();
  await page.goto("/dashboard/projects/sample-project/integrations?sample=1");
  await expect(page.getByRole("heading", { name: "GitHub connections" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Connected project repositories" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Import a source archive" })).toBeVisible();
  await page.getByRole("button", { name: "Discover repositories" }).click();
  await expect(page.getByText("studio-north/infra-tooling")).toBeVisible();
  await page.goto("/dashboard/projects/sample-project/repositories?sample=1");
  await expect(page.getByText("2 connected repositories")).toBeVisible();
  await expect(page.getByText("studio-north/atlas-web")).toBeVisible();
  await page.getByRole("link", { name: "Inspect source" }).click();
  await expect(page.getByRole("heading", { name: "Inspect connected source" })).toBeVisible();
  await expect(page.getByText("FastAPI")).toBeVisible();
  await expect(page.getByRole("link", { name: "Configure service" })).toBeVisible();
  expect(apiRequests.filter((request) => !["GET", "HEAD"].includes(request.method))).toEqual([]);
});

test("project workflows stay within mobile and tablet widths", async ({ page }) => {
  const routes = [
    "/dashboard/projects",
    "/dashboard/projects/sample-project",
    "/dashboard/projects/sample-project/integrations",
    "/dashboard/projects/sample-project/repositories",
    "/dashboard/projects/sample-project/repositories/11111111-1111-4111-8111-111111111111",
    "/dashboard/projects/sample-project/repositories/22222222-2222-4222-8222-222222222222",
    "/dashboard/projects/sample-project/services",
    "/dashboard/projects/sample-project/environments",
    "/dashboard/projects/sample-project/hosting",
    "/dashboard/projects/sample-project/delivery",
    "/dashboard/projects/sample-project/infrastructure",
    "/dashboard/projects/sample-project/resources",
    "/dashboard/projects/sample-project/resources/728f12ca-0000-4000-8000-000000000001",
    "/dashboard/projects/sample-project/settings",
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

test("retired demo URLs no longer serve old demo pages", async ({ page }) => {
  for (const route of ["/preview", "/demo"]) {
    await page.goto(route);
    await expect(page.getByText("404")).toBeVisible();
  }
});
