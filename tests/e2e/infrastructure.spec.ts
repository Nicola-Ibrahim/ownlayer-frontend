import { expect, test } from "@playwright/test";

const organizationId = "3ba52ee4-60c4-48b0-98bb-b8ac9fe6d0f0";
const projectId = "8f99a1ef-514b-4e16-9fbe-55bb7339a5d1";
const userId = "7bdd578f-a1c8-4ed2-83d1-3a4b62219bde";
const serverId = "192fddc1-bc8a-4bd1-a42c-bf81761011f1";
const project = {
  project_id: projectId,
  organization_id: organizationId,
  name: "Customer App",
  environments: [],
};
const identity = { user_id: userId, session_id: "e6a979c5-398c-41d4-8e36-9a9fc91ca7d1" };
const server = {
  server_id: serverId,
  organization_id: organizationId,
  name: "Development VPS",
  hostname: "dev.example.com",
  port: 22,
  username: "ownlayer",
  host_key_fingerprint: `SHA256:${"A".repeat(43)}`,
  status: "pending_verification",
  version: 1,
  created_at: "2026-01-15T12:00:00Z",
  verified_at: null,
  inspection: null,
};

test("source preparation reports backend inspection results for a selected repository revision", async ({
  page,
}) => {
  const repositoryId = "458f49c0-59ed-4274-8e36-0990fe27176d";
  const preparationId = "de2e4dde-9c52-4608-a01a-1e1dcf53ae0f";
  const repository = {
    id: repositoryId,
    project_id: projectId,
    connector_id: "8cb72071-6540-4163-92c7-62c93fb8ba00",
    provider_repository_id: "repo-1",
    slug: "example/customer-app",
    web_url: "https://github.com/example/customer-app",
    default_branch: "main",
    provider: "github",
    connected: true,
  };
  const envelope = { csrf_token: "fixture-token", principal: identity };
  let submitted: Record<string, unknown> | null = null;
  let submittedCount = 0;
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
    } else if (path === `/api/v1/projects/${projectId}/repositories/${repositoryId}`) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(repository) });
    } else if (path === `/api/v1/projects/${projectId}/repositories/${repositoryId}/members`) {
      await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    } else if (path === `/api/v1/projects/${projectId}/repositories/${repositoryId}/workflows`) {
      await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    } else if (path === `/api/v1/projects/${projectId}/onboarding`) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          project_id: projectId,
          stage: "draft",
          revision: 1,
          source_preparation_id: null,
          source_commit_sha: null,
          blueprint_id: null,
          blueprint_version: null,
          service_id: null,
          development_environment_id: null,
          production_environment_id: null,
          development_server_id: null,
          production_server_id: null,
          development_domain: null,
          production_domain: null,
          configuration_pull_request_number: null,
          configuration_branch: null,
          configuration_pull_request_url: null,
          configuration_head_commit_sha: null,
          completed_at: null,
          completion_deployment_id: null,
          development_server_configuration_operation_id: null,
          development_server_configuration_status: null,
          production_server_configuration_operation_id: null,
          production_server_configuration_status: null,
        }),
      });
    } else if (
      path === `/api/v1/projects/${projectId}/repositories/${repositoryId}/source-preparations` &&
      request.method() === "POST"
    ) {
      submitted = request.postDataJSON() as Record<string, unknown>;
      submittedCount += 1;
      await route.fulfill({
        status: 202,
        contentType: "application/json",
        body: JSON.stringify({
          preparation_id: preparationId,
          project_id: projectId,
          repository_id: repositoryId,
          requested_ref: "main",
          status: "succeeded",
          generation: 1,
          attempts: 1,
          created_at: "2026-01-15T12:00:00Z",
          completed_at: "2026-01-15T12:01:00Z",
          failure_code: null,
          application_module: null,
          dependency_manifest_path: null,
          inspection: {
            commit_sha: "a".repeat(40),
            archive_sha256: "b".repeat(64),
            expanded_size_bytes: 4096,
            application_type: "fastapi",
            detected_frameworks: ["FastAPI"],
            dockerfile_paths: ["Dockerfile"],
            dependency_manifest_paths: ["pyproject.toml"],
            ci_workflow_paths: [".github/workflows/test.yml"],
            deployment_configuration_paths: [],
            warnings: ["The entry point is inferred."],
            path_lists_truncated: false,
            manifest_scan_limited: false,
            application_module: "app.main:app",
            dependency_manifest_path: "pyproject.toml",
          },
        }),
      });
    } else {
      await route.fulfill({ status: 404, contentType: "application/json", body: '{"detail":"Not found"}' });
    }
  });

  await page.goto(`/dashboard/projects/${projectId}/repositories/${repositoryId}`);
  await page.getByText("Repository workflows and access").click();
  await page.getByRole("tab", { name: "Source inspection" }).click();
  await page.getByRole("button", { name: "Inspect source revision" }).click();
  await expect(page.getByText("Inspection complete")).toBeVisible();
  await expect(page.getByText("FastAPI", { exact: true })).toBeVisible();
  await expect(page.getByText(/Detected · Dockerfile/)).toBeVisible();
  await page.getByRole("button", { name: "Inspect again" }).click();
  await expect.poll(() => submittedCount).toBe(2);
  expect(submitted).toEqual({ ref: "main" });
});

test("server registration clears the private key and gates runtime setup on verification", async ({
  page,
}) => {
  let registered = false;
  let verified = false;
  let configured = false;
  const envelope = { csrf_token: "fixture-token", principal: identity };
  await page.setViewportSize({ width: 1440, height: 920 });
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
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
    } else if (path === `/api/v1/organizations/${organizationId}/servers` && request.method() === "GET") {
      const current = {
        ...server,
        status: verified ? "verified" : "pending_verification",
        verified_at: verified ? "2026-01-15T12:10:00Z" : null,
        inspection: verified
          ? {
              address: "dev.example.com",
              operating_system: "linux",
              distribution: "Ubuntu",
              os_version: "24.04",
              architecture: "x86_64",
              cpu_count: 4,
              memory_bytes: 8 * 1024 ** 3,
              available_storage_bytes: 80 * 1024 ** 3,
              docker_version: "27.0",
            }
          : null,
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(registered ? [current] : []),
      });
    } else if (path === `/api/v1/organizations/${organizationId}/servers` && request.method() === "POST") {
      const body = request.postDataJSON() as Record<string, unknown>;
      expect(body).toMatchObject({
        name: "Development VPS",
        hostname: "dev.example.com",
        port: 22,
        username: "ownlayer",
        host_key_fingerprint: `SHA256:${"A".repeat(43)}`,
      });
      expect(body.private_key).toContain("BEGIN OPENSSH PRIVATE KEY");
      registered = true;
      await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify(server) });
    } else if (
      path === `/api/v1/organizations/${organizationId}/servers/${serverId}/verify` &&
      request.method() === "POST"
    ) {
      verified = true;
      await route.fulfill({
        status: 202,
        contentType: "application/json",
        body: JSON.stringify({
          operation_id: "dc5a26bd-0040-4560-b759-75585233877d",
          organization_id: organizationId,
          server_id: serverId,
          status: "succeeded",
          attempts: 1,
          created_at: "2026-01-15T12:00:00Z",
          completed_at: "2026-01-15T12:10:00Z",
          error_code: null,
        }),
      });
    } else if (path === `/api/v1/organizations/${organizationId}/servers/${serverId}/verification`) {
      await route.fulfill(
        verified
          ? {
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({
                operation_id: "dc5a26bd-0040-4560-b759-75585233877d",
                organization_id: organizationId,
                server_id: serverId,
                status: "succeeded",
                attempts: 1,
                created_at: "2026-01-15T12:00:00Z",
                completed_at: "2026-01-15T12:10:00Z",
                error_code: null,
              }),
            }
          : { status: 404, contentType: "application/json", body: '{"detail":"Not found"}' },
      );
    } else if (
      path === `/api/v1/organizations/${organizationId}/servers/${serverId}/configuration` &&
      request.method() === "GET"
    ) {
      if (!configured)
        await route.fulfill({ status: 404, contentType: "application/json", body: '{"detail":"Not found"}' });
      else
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            operation_id: "693830af-a69f-4d35-a3d2-972b7d34fd8f",
            organization_id: organizationId,
            server_id: serverId,
            status: "succeeded",
            attempts: 1,
            created_at: "2026-01-15T12:00:00Z",
            completed_at: "2026-01-15T12:10:00Z",
            error_code: null,
          }),
        });
    } else if (
      path === `/api/v1/organizations/${organizationId}/servers/${serverId}/configure` &&
      request.method() === "POST"
    ) {
      configured = true;
      await route.fulfill({
        status: 202,
        contentType: "application/json",
        body: JSON.stringify({
          operation_id: "693830af-a69f-4d35-a3d2-972b7d34fd8f",
          organization_id: organizationId,
          server_id: serverId,
          status: "succeeded",
          attempts: 1,
          created_at: "2026-01-15T12:00:00Z",
          completed_at: "2026-01-15T12:10:00Z",
          error_code: null,
        }),
      });
    } else {
      await route.fulfill({ status: 404, contentType: "application/json", body: '{"detail":"Not found"}' });
    }
  });

  await page.goto(`/dashboard/projects/${projectId}/infrastructure`);
  await page.getByRole("link", { name: "Register VPS" }).click();
  await expect(page.getByRole("heading", { name: "Register a VPS" })).toBeVisible();
  await page.getByLabel("Server name").fill("Development VPS");
  await page.getByLabel("Hostname").fill("dev.example.com");
  await page.getByLabel("SSH username").fill("ownlayer");
  await page.getByLabel("Host key fingerprint").fill(`SHA256:${"A".repeat(43)}`);
  await page
    .getByLabel("SSH private key")
    .fill("-----BEGIN OPENSSH PRIVATE KEY-----\nfixture-key\n-----END OPENSSH PRIVATE KEY-----");
  await page.getByRole("button", { name: "Register server" }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/projects/${projectId}/infrastructure/${serverId}$`));
  const browserStorage = await page.evaluate(() =>
    JSON.stringify([...Object.entries(localStorage), ...Object.entries(sessionStorage)]),
  );
  expect(browserStorage).not.toContain("fixture-key");
  await expect(page.getByRole("heading", { name: "Verify customer server" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Verify server" })).toBeVisible();
  await page.getByRole("button", { name: "Verify server" }).click();
  const verificationDialog = page.getByRole("alertdialog");
  await expect(verificationDialog).toBeVisible();
  await verificationDialog.getByRole("button", { name: "Verify server" }).click();
  await expect(page.getByRole("heading", { name: "Verified customer server" })).toBeVisible();
  await expect(page.getByText("Ubuntu · x86_64")).toBeVisible();
  await page.getByRole("button", { name: "Install approved runtime" }).click();
  const configurationDialog = page.getByRole("alertdialog");
  await expect(configurationDialog).toBeVisible();
  await configurationDialog.getByRole("button", { name: "Install runtime" }).click();
  await expect(page.getByRole("button", { name: "Runtime configured" })).toBeVisible();
});
