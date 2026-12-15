import { expect, test } from "@playwright/test";

const userId = "7bdd578f-a1c8-4ed2-83d1-3a4b62219bde";
const sessionId = "e6a979c5-398c-41d4-8e36-9a9fc91ca7d1";
const profile = { user_id: userId, username: "atlas-user", display_name: "Atlas User" };

test("account profile and sessions use the backend identity contracts", async ({ page }) => {
  const unexpectedPaths: string[] = [];
  const requests: string[] = [];

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    requests.push(`${request.method()} ${path}`);

    if (path === "/api/v1/me/browser") {
      await route.fulfill({ json: { principal: { user_id: userId, session_id: sessionId } } });
    } else if (path === "/api/v1/me/browser/csrf") {
      await route.fulfill({
        json: { csrf_token: "fixture-csrf", principal: { user_id: userId, session_id: sessionId } },
      });
    } else if (path === "/api/v1/me/profile" && request.method() === "GET") {
      await route.fulfill({ json: profile });
    } else if (path === "/api/v1/me/profile" && request.method() === "PATCH") {
      const body = request.postDataJSON() as { display_name: string | null };
      await route.fulfill({ json: { ...profile, display_name: body.display_name } });
    } else if (path === "/api/v1/projects") {
      await route.fulfill({ json: [] });
    } else if (path === "/api/v1/organizations") {
      await route.fulfill({ json: [] });
    } else if (path === "/api/v1/me/sessions") {
      await route.fulfill({
        json: {
          items: [
            {
              session_id: sessionId,
              current: true,
              created_at: "2026-12-01T10:00:00Z",
              last_seen_at: "2026-12-15T10:00:00Z",
              idle_expires_at: "2026-12-22T10:00:00Z",
              absolute_expires_at: "2027-01-01T10:00:00Z",
            },
          ],
          next_cursor: null,
        },
      });
    } else {
      unexpectedPaths.push(`${request.method()} ${path}`);
      await route.fulfill({ status: 404, json: { detail: "Not found" } });
    }
  });

  await page.goto("/dashboard/account");
  await expect(page.getByRole("heading", { name: "My account" })).toBeVisible();
  await expect(page.getByText("atlas-user", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Username")).toHaveValue("atlas-user");
  await expect(page.getByLabel("Display name")).toHaveValue("Atlas User");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.setViewportSize({ width: 390, height: 844 });
  const horizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(horizontalOverflow).toBe(false);

  await page.getByLabel("Display name").fill("Atlas Operations");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status")).toContainText("Profile updated");
  expect(requests).toContain("PATCH /api/v1/me/profile");

  await page.getByRole("tab", { name: "Sessions" }).click();
  await expect(page.getByRole("heading", { name: "Active sessions", level: 2 })).toBeVisible();
  await expect(page.getByText("This browser")).toBeVisible();
  expect(unexpectedPaths).toEqual([]);
  expect(requests.some((item) => item.includes("/me/tokens"))).toBe(false);
  expect(requests.some((item) => item.includes("/me/security-history"))).toBe(false);
});
