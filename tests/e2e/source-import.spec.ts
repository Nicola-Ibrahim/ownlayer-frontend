import { expect, test } from "@playwright/test";
import type { Project } from "@/lib/api/contracts";

const organizationId = "3ba52ee4-60c4-48b0-98bb-b8ac9fe6d0f0";
const projectId = "8f99a1ef-514b-4e16-9fbe-55bb7339a5d1";
const connectorId = "8cb72071-6540-4163-92c7-62c93fb8ba00";
const userId = "7bdd578f-a1c8-4ed2-83d1-3a4b62219bde";

test("local source import reviews file risks before publishing the archive to GitHub", async ({ page }) => {
  const project: Project = {
    project_id: projectId,
    organization_id: organizationId,
    name: "Customer App",
    environments: [],
  };
  const connector = {
    id: connectorId,
    project_id: projectId,
    provider: "github",
    account: "customer-dev",
    connected_by: userId,
    connected_at: "2026-12-15T10:00:00Z",
    connected: true,
  };
  const envelope = {
    csrf_token: "fixture-token",
    principal: { user_id: userId, session_id: "e6a979c5-398c-41d4-8e36-9a9fc91ca7d1" },
  };
  const review = {
    import_id: "b1cb1c92-8f66-45a6-bfd5-2353c6b367bb",
    archive_sha256: "a".repeat(64),
    expanded_size_bytes: 420,
    warning:
      "Filename checks are indicators only. Review every file and remove credentials before publishing; this is not complete secret detection. Acknowledging a GitHub Actions workflow file may allow that workflow to run when the repository is created.",
    files: [
      { path: "app.py", size_bytes: 80, sha256: "b".repeat(64), warnings: [] },
      { path: ".env", size_bytes: 50, sha256: "c".repeat(64), warnings: ["environment_file"] },
      { path: ".git/config", size_bytes: 20, sha256: "d".repeat(64), warnings: ["repository_metadata"] },
      {
        path: ".github/workflows/deploy.yml",
        size_bytes: 270,
        sha256: "e".repeat(64),
        warnings: ["ci_workflow"],
      },
    ],
  };
  let repositories: unknown[] = [];
  let published = false;
  await page.on("dialog", (dialog) => dialog.accept());
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === "/api/v1/me/browser" || path === "/api/v1/me/browser/csrf") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(envelope) });
    } else if (path === "/api/v1/me/profile") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ user_id: userId, username: "owner", display_name: null }),
      });
    } else if (path === "/api/v1/projects") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([project]) });
    } else if (path === "/api/v1/organizations") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            organization_id: organizationId,
            name: "Customer Org",
            role: "owner",
            max_projects: null,
            max_members: null,
          },
        ]),
      });
    } else if (path === `/api/v1/projects/${projectId}/members`) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([{ user_id: userId, username: "owner", role: "admin", is_active: true }]),
      });
    } else if (path === `/api/v1/projects/${projectId}`) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(project) });
    } else if (path === `/api/v1/projects/${projectId}/connectors`) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([connector]),
      });
    } else if (path === `/api/v1/projects/${projectId}/repositories`) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(repositories),
      });
    } else if (path === `/api/v1/projects/${projectId}/connectors/${connectorId}/source-import/review`) {
      expect(request.method()).toBe("POST");
      expect(request.headers()["content-type"]).toBe("application/zip");
      expect(request.postDataBuffer()?.toString()).toBe("mock-zip-bytes");
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(review) });
    } else if (path === `/api/v1/projects/${projectId}/connectors/${connectorId}/source-import/publish`) {
      const requestUrl = new URL(request.url());
      expect(requestUrl.searchParams.get("import_id")).toBe(review.import_id);
      expect(requestUrl.searchParams.get("archive_sha256")).toBe(review.archive_sha256);
      expect(requestUrl.searchParams.get("repository_name")).toBe("local-app");
      expect(requestUrl.searchParams.getAll("exclude_path")).toEqual([".git/config", ".env"]);
      expect(requestUrl.searchParams.getAll("approve_warning_path")).toEqual([
        ".github/workflows/deploy.yml",
      ]);
      expect(request.postDataBuffer()?.toString()).toBe("mock-zip-bytes");
      const repository = {
        id: "458f49c0-59ed-4274-8e36-0990fe27176d",
        project_id: projectId,
        connector_id: connectorId,
        provider: "github",
        provider_repository_id: "github:customer-dev/local-app",
        slug: "customer-dev/local-app",
        web_url: "https://github.com/customer-dev/local-app",
        default_branch: "main",
        connected: true,
      };
      repositories = [repository];
      published = true;
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ ...repository, import_id: review.import_id }),
      });
    } else {
      await route.fulfill({ status: 404, contentType: "application/json", body: '{"detail":"Not found"}' });
    }
  });

  await page.goto(`/dashboard/projects/${projectId}/integrations`);
  await page.getByLabel("ZIP archive").setInputFiles({
    name: "local-app.zip",
    mimeType: "application/zip",
    buffer: Buffer.from("mock-zip-bytes"),
  });
  await expect(page.getByRole("heading", { name: "Import local source" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Archive review" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Review files" })).toBeVisible();
  await expect(page.getByText("Filename checks are indicators only.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Create private repository and connect" })).toBeDisabled();
  await page.getByRole("listitem").filter({ hasText: ".env" }).getByLabel("Exclude").check();
  await page
    .getByRole("listitem")
    .filter({ hasText: ".github/workflows/deploy.yml" })
    .getByLabel("Keep and acknowledge")
    .check();
  await expect(page.getByRole("button", { name: "Create private repository and connect" })).toBeEnabled();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    )
    .toBe(true);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const files = document.querySelector("[aria-label='Reviewed archive files']");
        const form = document.querySelector("[class*='repositoryForm']");
        return !!files && !!form && files.getBoundingClientRect().bottom <= form.getBoundingClientRect().top;
      }),
    )
    .toBe(true);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole("button", { name: "Create private repository and connect" }).click();
  await expect(page.getByRole("status").getByText(/customer-dev\/local-app was published/)).toBeVisible();
  await expect(page.getByRole("link", { name: "View connected repositories" })).toBeVisible();
  expect(published).toBe(true);
});
