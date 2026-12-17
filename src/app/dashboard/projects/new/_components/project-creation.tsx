"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { createOrganizationProject } from "@/lib/api/identity";
import { useWorkspace } from "@/providers/workspace-provider";
import { isSampleWorkspaceEnabled } from "@/lib/sample/session";

export function ProjectCreation() {
  const { organizations, loading, refresh, rememberCreatedProject } = useWorkspace();
  const router = useRouter();
  const searchParams = useSearchParams();
  const preferredOrganization = searchParams.get("organizationId");
  const [organizationOverride, setOrganizationOverride] = useState("");
  const [projectName, setProjectName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sampleMode = isSampleWorkspaceEnabled();

  const organizationId = organizations.some(
    (organization) => organization.organization_id === organizationOverride,
  )
    ? organizationOverride
    : (organizations.find((item) => item.organization_id === preferredOrganization)?.organization_id ??
      organizations[0]?.organization_id ??
      "");

  const organization = organizations.find((item) => item.organization_id === organizationId);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sampleMode) {
      setError("The sample workspace is read only. This action was not sent to your backend.");
      return;
    }
    if (!organizationId || !projectName.trim()) return;
    setBusy(true);
    setError("");
    try {
      const created = await createOrganizationProject(organizationId, projectName.trim());
      await refresh();
      rememberCreatedProject(created);
      router.push(`/dashboard/projects/${created.project_id}/integrations`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create project");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="content-wrap grid content-start gap-5">
      <header className="page-heading mb-0">
        <div>
          <h1 className="mb-[6px] text-[30px] font-semibold leading-[1.35] tracking-[-.04em] max-[740px]:text-[26px]">
            Create a project
          </h1>
          <p className="text-sm leading-[1.35]">
            Group your repositories, services and environments in a single workspace.
          </p>
        </div>
      </header>
      {sampleMode && (
        <p className="alert info" role="status">
          The sample workspace is read only. Project creation is disabled.
        </p>
      )}
      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">Loading workspaces…</p>
      ) : !organizations.length ? (
        <section className="panel m-0 grid max-w-[520px] content-start justify-items-start gap-3 p-6 max-[740px]:p-4">
          <h2 className="m-0 text-[18px] font-semibold">Create a workspace first</h2>
          <p className="m-0 text-xs leading-[1.5] text-ownlayer-muted">
            A workspace owns its projects, members and infrastructure connections.
          </p>
          <Link className="primary-button max-[740px]:w-full" href="/setup/workspace">
            Create workspace
          </Link>
          <Link className="secondary-button max-[740px]:w-full" href="/dashboard/projects">
            Cancel
          </Link>
        </section>
      ) : (
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(250px,0.98fr)] items-start gap-6 max-[740px]:grid-cols-1 max-[740px]:gap-3">
          <form
            className="panel m-0 grid content-start gap-[18px] rounded-xl p-6 max-[740px]:p-4"
            onSubmit={(event) => void submit(event)}
          >
            <h2 className="m-0 text-[18px] font-semibold">Project details</h2>
            <label className="grid gap-1.5 text-[13px] font-medium">
              Workspace
              <select
                className="!h-[42px] !w-full !rounded-[7px] !bg-ownlayer-surface-subtle !text-sm"
                required
                value={organizationId}
                onChange={(event) => setOrganizationOverride(event.target.value)}
              >
                {organizations.map((item) => (
                  <option key={item.organization_id} value={item.organization_id}>
                    {item.name}
                  </option>
                ))}
              </select>
              <small className="text-xs font-normal leading-[1.35] text-ownlayer-muted">
                Choose the workspace that will own this project.
              </small>
            </label>
            <label className="grid gap-1.5 text-[13px] font-medium">
              Project name
              <input
                className="!h-[42px] !w-full !rounded-[7px] !bg-ownlayer-surface-subtle !text-sm"
                required
                maxLength={100}
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
                placeholder="Atlas API"
              />
              <small className="text-xs font-normal leading-[1.35] text-ownlayer-muted">
                Choose a unique project name.
              </small>
            </label>
            <div className="flex flex-wrap gap-2 border-t border-ownlayer-border pt-3 max-[740px]:grid">
              <button
                className="primary-button min-h-11 min-w-[180px] max-[740px]:w-full"
                disabled={busy || sampleMode || !organizationId || !projectName.trim()}
              >
                {busy ? "Creating project…" : "Create project"}
              </button>
              <Link
                className="secondary-button min-h-11 min-w-[102px] max-[740px]:w-full"
                href="/dashboard/projects"
              >
                Cancel
              </Link>
            </div>
          </form>
          <aside className="panel m-0 grid content-start gap-[14px] rounded-xl p-6 max-[740px]:p-4">
            <h2 className="m-0 text-[18px] font-semibold">A project is a system</h2>
            <p className="m-0 text-[13px] leading-[1.35] text-ownlayer-muted">
              Connect repositories and services after creation. Hosting setup is optional.
            </p>
            <dl className="m-0 grid gap-3">
              <div className="grid gap-1 border-t border-ownlayer-border pt-[10px]">
                <dt className="text-[12px] text-ownlayer-muted">Organization</dt>
                <dd className="m-0 text-sm">{organization?.name ?? "Select a workspace"}</dd>
              </div>
              <div className="grid gap-1 border-t border-ownlayer-border pt-[10px]">
                <dt className="text-[12px] text-ownlayer-muted">Ownership</dt>
                <dd className="m-0 text-sm">Customer-owned</dd>
              </div>
            </dl>
          </aside>
        </div>
      )}
    </div>
  );
}
