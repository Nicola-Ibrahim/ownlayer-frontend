import { expect, test } from "@playwright/test";

test("fictional preview works without an authenticated backend and switches theme", async ({ page }) => {
  const apiRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/v1/")) apiRequests.push(request.url());
  });
  await page.goto("/preview");
  await expect(
    page.getByText("All names, projects, resources and events shown here are fictional."),
  ).toBeVisible();
  await expect(page.locator(".sidebar")).toHaveCSS("width", "244px");
  await expect(page.locator(".main-content")).toHaveCSS("min-width", "0px");
  await page.getByRole("button", { name: /All projects/ }).click();
  await expect(page.getByRole("heading", { name: "All projects" })).toBeVisible();

  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(apiRequests).toEqual([]);
});

test("demo compatibility route points to the same preview", async ({ page }) => {
  await page.goto("/demo");
  await expect(page).toHaveURL(/\/preview$/);
  await expect(
    page.getByText("All names, projects, resources and events shown here are fictional."),
  ).toBeVisible();
});
