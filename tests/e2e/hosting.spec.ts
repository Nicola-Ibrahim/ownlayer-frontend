import { expect, test } from "@playwright/test";

const organizationId = "3ba52ee4-60c4-48b0-98bb-b8ac9fe6d0f0";
const projectId = "8f99a1ef-514b-4e16-9fbe-55bb7339a5d1";
const userId = "7bdd578f-a1c8-4ed2-83d1-3a4b62219bde";

test("hosting setup exposes backend stages and gates configuration on verified prerequisites", async ({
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

  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const response = (body: unknown, status = 200) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "/api/v1/me/browser" || path === "/api/v1/me/browser/csrf") {
      await response(envelope);
    } else if (path === "/api/v1/me/profile") {
      await response({ user_id: userId, username: "owner", display_name: null });
    } else if (path === "/api/v1/projects") {
      await response([project]);
    } else if (path === "/api/v1/organizations") {
      await response([
        {
          organization_id: organizationId,
          name: "Customer Org",
          role: "owner",
          max_projects: null,
          max_members: null,
        },
      ]);
    } else if (path === `/api/v1/projects/${projectId}/members`) {
      await response([{ user_id: userId, username: "owner", role: "admin", is_active: true }]);
    } else if (path === `/api/v1/projects/${projectId}`) {
      await response(project);
    } else if (path === `/api/v1/projects/${projectId}/onboarding`) {
      await response({
        project_id: projectId,
        stage: "draft",
        revision: 1,
        source_preparation_id: null,
        blueprint_id: null,
        service_id: null,
      });
    } else if (path === `/api/v1/projects/${projectId}/hosting-blueprints`) {
      await response([
        {
          id: "fastapi-vps",
          version: "1",
          name: "FastAPI on customer VPS",
          description: "Two verified customer-managed servers.",
        },
      ]);
    } else if (path === `/api/v1/projects/${projectId}/services`) {
      await response([]);
    } else if (path === `/api/v1/organizations/${organizationId}/servers`) {
      await response([]);
    } else {
      await response({ detail: "Not found" }, 404);
    }
  });

  await page.goto(`/dashboard/projects/${projectId}/hosting`);
  await expect(page.getByRole("heading", { name: "Hosting setup" })).toBeVisible();
  const stepper = page.getByRole("navigation", { name: "Hosting setup steps" });
  await expect(stepper.getByRole("link", { name: /Source/ })).toHaveAttribute("href", "#hosting-step-source");
  const activeStep = stepper.locator("a").filter({ hasText: "Source" });
  await expect(activeStep).toHaveCSS("color", "rgb(112, 225, 181)");
  await expect(stepper.getByRole("link", { name: /Services/ })).toHaveAttribute(
    "href",
    "#hosting-step-services",
  );
  await expect(stepper.getByRole("link", { name: /Infrastructure/ })).toHaveAttribute(
    "href",
    "#hosting-step-infrastructure",
  );
  await expect(stepper.getByRole("link", { name: /Architecture/ })).toHaveAttribute(
    "href",
    "#hosting-step-architecture",
  );
  await expect(stepper.getByRole("link", { name: /Launch/ })).toHaveAttribute("href", "#hosting-step-launch");
  await expect(page.getByRole("heading", { name: "Start with your source" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Project context" })).toBeVisible();
  await page.getByRole("button", { name: "Continue to blueprint" }).click();
  await expect(page.getByRole("button", { name: "Select blueprint" })).toBeDisabled();
  await expect(page.getByText("Choose a service", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Configure" }).getByRole("link", { name: "Services" }),
  ).toHaveAttribute("href", `/dashboard/projects/${projectId}/services`);
  await expect(
    page.getByRole("navigation", { name: "Configure" }).getByRole("link", { name: "Environments" }),
  ).toHaveAttribute("href", `/dashboard/projects/${projectId}/environments`);
  await expect(page.getByRole("link", { name: "Register server" })).toHaveAttribute(
    "href",
    `/dashboard/projects/${projectId}/infrastructure`,
  );

  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(activeStep).toHaveCSS("color", "rgb(8, 121, 82)");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
});
