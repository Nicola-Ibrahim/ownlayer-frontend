import { expect, test } from "@playwright/test";

const projectId = "8f99a1ef-514b-4e16-9fbe-55bb7339a5d1";
const organizationId = "3ba52ee4-60c4-48b0-98bb-b8ac9fe6d0f0";
const userId = "7bdd578f-a1c8-4ed2-83d1-3a4b62219bde";
const sessionId = "e6a979c5-398c-41d4-8e36-9a9fc91ca7d1";
const stackId = "89df86c8-7f6a-4b79-9a0f-18ad2f17e66d";
const runId = "3ffb16a4-6bcf-4f69-87fa-430ea8dc7f10";
const project = {
  project_id: projectId,
  organization_id: organizationId,
  name: "Fixture Project",
  environments: [],
};
const organization = {
  organization_id: organizationId,
  name: "Fixture Organization",
  role: "owner",
  max_projects: null,
  max_members: null,
};
const stack = {
  stack_id: stackId,
  organization_id: organizationId,
  connection_id: "8c82c383-b27e-4e35-95ed-6df9fbdc18f9",
  name: "fixture-stack",
  blueprint: "aws-fastapi-vps-postgresql",
  blueprint_version: "1",
  status: "ready",
  revision: 1,
  version: 1,
  created_at: "2026-12-15T10:00:00Z",
  updated_at: "2026-12-15T10:00:00Z",
};
const plannedRun = {
  run_id: runId,
  organization_id: organizationId,
  stack_id: stackId,
  stack_revision: 1,
  status: "planned",
  attempts: 1,
  created_at: "2026-12-15T10:00:00Z",
  updated_at: "2026-12-15T10:01:00Z",
  deadline_at: "2026-12-15T11:00:00Z",
  plan_digest: "a".repeat(64),
  plan_summary: ["1 to add", "0 to change", "0 to destroy"],
  approved_by: null,
  approved_at: null,
  outputs: null,
  completed_at: null,
  error_code: null,
};

function identityFixtureResponse(pathname: string): { value: unknown; status?: number } | null {
  const principal = { user_id: userId, session_id: sessionId };
  if (pathname === "/api/v1/me/browser") return { value: { principal } };
  if (pathname === "/api/v1/me/browser/csrf") return { value: { principal, csrf_token: "fixture-csrf" } };
  if (pathname === "/api/v1/me/profile")
    return { value: { user_id: userId, username: "atlas-user", display_name: null } };
  if (pathname === "/api/v1/projects") return { value: [project] };
  if (pathname === `/api/v1/projects/${projectId}`) return { value: project };
  if (pathname === "/api/v1/organizations") return { value: [organization] };
  if (pathname === `/api/v1/projects/${projectId}/members`)
    return { value: [{ user_id: userId, username: "atlas-user", role: "admin", is_active: true }] };
  if (pathname === `/api/v1/organizations/${organizationId}/servers`) return { value: [] };
  if (pathname === `/api/v1/projects/${projectId}/summary`) return { value: {} };
  return null;
}

async function setTheme(page: import("@playwright/test").Page, theme: "dark" | "light") {
  if ((await page.locator("html").getAttribute("data-theme")) !== theme) {
    await page.getByRole("button", { name: `Switch to ${theme} theme` }).click();
  }
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

async function expectNoHorizontalOverflow(page: import("@playwright/test").Page) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
}

test("optional Terraform stays unavailable when the backend omits its feature-gated routes", async ({
  page,
}) => {
  let awsConnectionRequests = 0;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    const base = identityFixtureResponse(pathname);
    if (base) {
      await route.fulfill({ status: base.status ?? 200, json: base.value });
    } else if (pathname === `/api/v1/organizations/${organizationId}/terraform-stacks`) {
      await route.fulfill({ status: 404, json: { detail: "Not found" } });
    } else if (pathname.includes("aws-connections")) {
      awsConnectionRequests += 1;
      await route.fulfill({ status: 404, json: { detail: "Not found" } });
    } else {
      await route.fulfill({ status: 404, json: { detail: "Not found" } });
    }
  });

  await page.goto(`/dashboard/projects/${projectId}/infrastructure`);
  await expect(page.getByRole("heading", { name: "Customer infrastructure" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "AWS Terraform" })).toBeVisible();
  await expect(page.getByText("This feature is not enabled for this Ownlayer deployment.")).toBeVisible();
  await expect(page.getByLabel("IAM role ARN")).toHaveCount(0);
  expect(awsConnectionRequests).toBe(0);
});

test("enabled Terraform requires AWS charge acknowledgement and applies only the reviewed plan", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let connectionCreated = false;
  let stackCreated = false;
  let planRequested = false;
  let planApproved = false;
  let connectionRequestBody: Record<string, unknown> | null = null;
  let stackRequestBody: Record<string, unknown> | null = null;
  let approvalRequestBody: Record<string, unknown> | null = null;

  page.on("dialog", (dialog) => dialog.accept());
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    const method = request.method();
    const base = identityFixtureResponse(pathname);
    if (base) {
      await route.fulfill({ status: base.status ?? 200, json: base.value });
    } else if (pathname === `/api/v1/organizations/${organizationId}/aws-connections` && method === "POST") {
      connectionRequestBody = request.postDataJSON() as Record<string, unknown>;
      connectionCreated = true;
      await route.fulfill({
        status: 201,
        json: {
          connection_id: stack.connection_id,
          organization_id: organizationId,
          account_id: "123456789012",
          role_arn: "arn:aws:iam::123456789012:role/ownlayer",
          region: "eu-central-1",
          state_bucket: "ownlayer-state-fixture",
          state_key_prefix: "ownlayer/state",
          verified_at: "2026-12-15T10:00:00Z",
          version: 1,
        },
      });
    } else if (pathname === `/api/v1/organizations/${organizationId}/terraform-stacks` && method === "GET") {
      await route.fulfill({ json: { items: stackCreated ? [stack] : [] } });
    } else if (pathname === `/api/v1/organizations/${organizationId}/terraform-stacks` && method === "POST") {
      stackRequestBody = request.postDataJSON() as Record<string, unknown>;
      stackCreated = true;
      await route.fulfill({ status: 201, json: stack });
    } else if (pathname === `/api/v1/organizations/${organizationId}/terraform-stacks/${stackId}/runs`) {
      await route.fulfill({
        json: {
          items: planRequested ? [{ ...plannedRun, status: planApproved ? "applying" : "planned" }] : [],
        },
      });
    } else if (
      pathname === `/api/v1/organizations/${organizationId}/terraform-stacks/${stackId}/plans` &&
      method === "POST"
    ) {
      planRequested = true;
      await route.fulfill({
        status: 202,
        json: { ...plannedRun, status: "pending", plan_digest: null, plan_summary: null },
      });
    } else if (
      pathname ===
        `/api/v1/organizations/${organizationId}/terraform-stacks/${stackId}/runs/${runId}/approve` &&
      method === "POST"
    ) {
      approvalRequestBody = request.postDataJSON() as Record<string, unknown>;
      planApproved = true;
      await route.fulfill({ status: 202, json: { ...plannedRun, status: "applying" } });
    } else {
      await route.fulfill({ status: 404, json: { detail: "Not found" } });
    }
  });

  await page.goto(`/dashboard/projects/${projectId}/infrastructure`);
  await expect(page.getByRole("heading", { name: "AWS Terraform" })).toBeVisible();
  await page.getByRole("button", { name: "Open AWS Terraform" }).click();
  await expect(page.getByRole("heading", { name: "Connect AWS role" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await setTheme(page, "light");
  await expectNoHorizontalOverflow(page);
  await setTheme(page, "dark");
  await expect(page.getByRole("heading", { name: "Customer AWS account" })).toBeVisible();
  await expect(
    page.getByText("AWS Terraform · Available only when enabled for this Ownlayer deployment."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Verify AWS connection" })).toHaveCSS("width", "224px");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: "AWS Terraform" })).toBeVisible();
  await page.getByRole("button", { name: "Open AWS Terraform" }).click();
  await page.getByLabel("IAM role ARN").fill("arn:aws:iam::123456789012:role/ownlayer");
  await page.getByLabel("External ID").fill("customer-external-id-123");
  await page.getByLabel("AWS region").fill("eu-central-1");
  await page.getByLabel("Customer S3 state bucket").fill("ownlayer-state-fixture");
  await page.getByRole("button", { name: "Verify AWS connection" }).click();
  await expect(page.getByText(/AWS account 123456789012 verified/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Prepare infrastructure stack" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await setTheme(page, "light");
  await expectNoHorizontalOverflow(page);
  await setTheme(page, "dark");
  await expect(page.getByRole("heading", { name: "Versioned blueprint" })).toBeVisible();
  await expect(page.getByText("✓ AWS verified")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Fixed blueprint" })).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Connect AWS role" })).toBeVisible();
  await expect(page.getByText("Verified", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: "AWS Terraform" })).toBeVisible();
  await page.getByRole("button", { name: "Open AWS Terraform" }).click();
  await expect(page.getByRole("heading", { name: "Prepare infrastructure stack" })).toBeVisible();
  expect(connectionCreated).toBe(true);
  expect(connectionRequestBody).toMatchObject({
    role_arn: "arn:aws:iam::123456789012:role/ownlayer",
    external_id: "customer-external-id-123",
  });
  await expect(page.getByLabel("External ID")).toHaveCount(0);

  await page.getByLabel("Stack name").fill("fixture-stack");
  await page.getByLabel("SSH public key").fill("ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIFixturePublicKey");
  await page.getByLabel("SSH management CIDR").fill("203.0.113.8/32");
  await page.getByLabel("PostgreSQL storage (GiB)").fill("100");
  await page.getByRole("button", { name: "Register Terraform stack" }).click();
  await expect(page.getByRole("heading", { name: "fixture-stack" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Registered stack" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await setTheme(page, "light");
  await expectNoHorizontalOverflow(page);
  await setTheme(page, "dark");
  await expect(
    page.getByText("Registration stores the versioned blueprint. It does not create cloud resources yet."),
  ).toBeVisible();
  expect(stackCreated).toBe(true);
  expect(stackRequestBody).toMatchObject({
    connection_id: stack.connection_id,
    name: "fixture-stack",
    management_cidr: "203.0.113.8/32",
    database_storage_gib: 100,
  });

  await page.getByRole("button", { name: "Create plan" }).click();
  await expect(page.getByText("1 to add")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sanitized plan summary" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Approval details" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await setTheme(page, "light");
  await expectNoHorizontalOverflow(page);
  await setTheme(page, "dark");
  await expect(page.getByLabel("Plan digest (shortened)")).toBeVisible();
  const approve = page.getByRole("button", { name: "Approve and apply" });
  await expect(approve).toBeDisabled();
  await page.getByLabel("I acknowledge AWS charges may apply.").check();
  await expect(approve).toBeEnabled();
  await approve.click();
  const approvalDialog = page.getByRole("alertdialog");
  await expect(approvalDialog).toBeVisible();
  await approvalDialog.getByRole("button", { name: "Approve and apply" }).click();
  await expect(page.getByRole("heading", { name: "Terraform apply status" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Apply operation" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Customer-owned resources" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await setTheme(page, "light");
  await expectNoHorizontalOverflow(page);
  expect(planRequested).toBe(true);
  expect(planApproved).toBe(true);
  expect(approvalRequestBody).toEqual({
    plan_digest: "a".repeat(64),
    acknowledge_customer_cloud_costs: true,
  });
});
