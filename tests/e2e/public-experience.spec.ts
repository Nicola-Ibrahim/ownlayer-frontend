import { expect, test } from "@playwright/test";

test("Ownlayer landing stays readable across themes and mobile widths", async ({ page }) => {
  await page.goto("/");
  await page.setViewportSize({ width: 1440, height: 1100 });
  await expect(
    page.getByRole("heading", { name: "Your code. Your infrastructure. Your control." }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Explore demo" })).toHaveCount(2);
  await expect(page.locator("header").getByRole("link", { name: "Explore demo" })).toHaveAttribute(
    "href",
    "/dashboard/projects/sample-project?sample=1",
  );
  await expect(
    page.getByText("Build once, promote releases and keep your infrastructure portable."),
  ).toBeVisible();

  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(250, 250, 250)");
  const widths = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(widths.content).toBeLessThanOrEqual(widths.viewport);
});

test("legacy saved theme preference migrates to the Ownlayer key", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("dh-theme", "light"));
  await page.goto("/login");

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem("ownlayer-theme"))).toBe("light");
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem("dh-theme"))).toBeNull();
});

test("beta invitation uses the backend contract and never renders its secret", async ({ page }) => {
  const secret = "invite-secret-".padEnd(48, "x");
  await page.route("**/api/v1/auth/beta-invitations/accept", async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({
      secret,
      password: "a-secure-password",
    });
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ user_id: "8f99a1ef-514b-4e16-9fbe-55bb7339a5d1", username: "new-member" }),
    });
  });

  await page.goto(`/accept-invitation?secret=${encodeURIComponent(secret)}`);
  await expect(page).toHaveURL(/\/accept-invitation$/);
  await expect(page.locator("input[readonly]")).toHaveValue("Invitation link detected");
  await expect(page.getByText(secret)).toHaveCount(0);
  await page.getByLabel("Password").fill("a-secure-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Username: new-member")).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login");
});
