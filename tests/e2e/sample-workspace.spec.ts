import { expect, test } from "@playwright/test";

test("local sample workspace opens the real dashboard without login or backend writes", async ({ page }) => {
  const apiRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/v1/")) apiRequests.push(request.url());
  });

  await page.goto("/login");
  await expect(page.getByRole("link", { name: "Enter sample workspace" })).toBeVisible();
  apiRequests.length = 0;
  await page.goto("/dashboard/projects/sample-project?sample=1");
  await expect(page.locator(".sample-workspace-banner")).toContainText("Sample workspace · read only");
  await expect(page.getByRole("heading", { name: "Atlas API" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Development" })).toBeVisible();
  await page.getByRole("link", { name: "Services" }).click();
  await expect(page.getByRole("heading", { name: "atlas-api", exact: true })).toBeVisible();
  expect(apiRequests).toEqual([]);
});

test("retired demo URLs no longer serve old demo pages", async ({ page }) => {
  for (const route of ["/preview", "/demo"]) {
    await page.goto(route);
    await expect(page.getByText("404")).toBeVisible();
  }
});
