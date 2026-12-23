"use client";

import { alertClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createOrganization } from "@/lib/api/identity";
import { isSampleWorkspaceEnabled } from "@/lib/sample/session";

export function WorkspaceSetup() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const workspace = await createOrganization(name.trim());
      router.push(`/dashboard/projects/new?organizationId=${encodeURIComponent(workspace.organization_id)}`);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create workspace");
    } finally {
      setBusy(false);
    }
  }

  const sampleMode = isSampleWorkspaceEnabled();

  return (
    <main className="min-h-screen bg-ownlayer-background text-ownlayer-text">
      <header className="flex min-h-[76px] items-center gap-6 border-b border-ownlayer-border bg-ownlayer-surface-subtle px-6 py-4 max-[740px]:min-h-16 max-[740px]:gap-3 max-[740px]:px-4 max-[740px]:py-3">
        <Link className="text-[20px] font-bold text-ownlayer-brand no-underline" href="/dashboard/projects">
          ownlayer
        </Link>
        <span className="flex-1 text-[13px] text-ownlayer-muted max-[740px]:text-[11px]">
          Workspace / Setup
        </span>
      </header>
      <div className="grid min-w-0 min-h-[calc(100vh-76px)] place-items-center px-6 py-9 max-[740px]:min-h-[calc(100vh-64px)] max-[740px]:px-4 max-[740px]:py-6">
        <div className="grid min-w-0 w-full max-w-[1080px] grid-cols-[minmax(0,720px)_minmax(250px,336px)] items-start gap-6 max-[740px]:grid-cols-1 max-[740px]:gap-3">
          <form
            className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none m-0 grid content-start gap-4 rounded-lg p-7 max-[740px]:p-4"
            onSubmit={(event) => void submit(event)}
          >
            <h1 className="m-0 text-[28px] font-semibold leading-[1.35] max-[740px]:text-[24px]">
              Create your workspace
            </h1>
            <p className="m-0 text-sm leading-[1.35] text-ownlayer-muted">
              A workspace owns projects, members and infrastructure connections.
            </p>
            {error && (
              <p className={alertClassName("error")} role="alert">
                {error}
              </p>
            )}
            <label className="grid min-w-0 gap-1.5 text-xs font-medium">
              Workspace name
              <input
                className="!h-10 !w-[min(100%,310px)] !rounded-lg !text-sm"
                required
                maxLength={100}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Studio North"
              />
              <small className="text-xs font-normal text-ownlayer-muted">Choose a name for your team.</small>
            </label>
            <div className="grid min-w-0 gap-1.5 rounded-lg border border-ownlayer-border bg-ownlayer-surface-subtle p-4">
              <strong className="text-sm font-semibold">Personal or team workspace</strong>
              <span className="text-[13px] leading-[1.5] text-ownlayer-muted">
                Use the same organization model for individual developers and small teams.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 max-[740px]:grid">
              <button
                className={buttonClassName("primary", "min-h-11 min-w-[280px] max-[740px]:w-full")}
                disabled={busy || sampleMode || !name.trim()}
              >
                {busy ? "Creating workspace…" : "Create workspace"}
              </button>
              <Link
                className={buttonClassName("secondary", "min-h-9 min-w-[190px] max-[740px]:w-full")}
                href="/dashboard/projects/new"
              >
                Choose existing
              </Link>
            </div>
          </form>
          <aside className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none m-0 grid content-start gap-3 rounded-lg bg-ownlayer-surface-subtle p-6 max-[740px]:p-4">
            <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase m-0">
              IMPLEMENTATION REFERENCE
            </div>
            <h2 className="m-0 text-[18px] font-semibold">Organization ownership</h2>
            <p className="m-0 text-[13px] leading-[1.35] text-ownlayer-muted">
              The creator becomes the organization owner. Existing organizations can be selected instead.
            </p>
            <small className="border-t border-ownlayer-border pt-[10px] text-[12px] leading-[1.5] text-ownlayer-muted">
              Illustrative data · No real authorization or infrastructure operation
            </small>
          </aside>
        </div>
      </div>
    </main>
  );
}
