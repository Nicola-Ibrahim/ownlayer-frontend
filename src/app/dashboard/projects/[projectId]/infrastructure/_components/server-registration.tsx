"use client";

import { alertClassName, noticeClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { isSampleWorkspaceEnabled } from "@/lib/sample/session";
import { registerCustomerServer } from "@/lib/api/infrastructure";
import { useWorkspace } from "@/providers/workspace-provider";

export function ServerRegistration() {
  const { project, organizations } = useWorkspace();
  const router = useRouter();
  const organizationId = project?.organization_id ?? "";
  const organization = organizations.find((item) => item.organization_id === organizationId);
  const canManage = ["owner", "admin"].includes(organization?.role ?? "");
  const sampleMode = isSampleWorkspaceEnabled();
  const [name, setName] = useState("");
  const [hostname, setHostname] = useState("");
  const [port, setPort] = useState("22");
  const [username, setUsername] = useState("");
  const [fingerprint, setFingerprint] = useState("");
  const [privateKey, setPrivateKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const ready = name.trim() && hostname.trim() && username.trim() && fingerprint.trim() && privateKey.trim();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!organizationId || !canManage || sampleMode || !ready) return;
    setBusy(true);
    setError("");
    try {
      const server = await registerCustomerServer(organizationId, {
        name: name.trim(),
        hostname: hostname.trim(),
        port: Number(port),
        username: username.trim(),
        host_key_fingerprint: fingerprint.trim(),
        private_key: privateKey,
      });
      router.push(`/dashboard/projects/${project?.project_id}/infrastructure/${server.server_id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not register the server");
    } finally {
      setPrivateKey("");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10 grid content-start gap-5">
      <header className="flex min-h-[66px] items-start justify-between">
        <div>
          <h1 className="mb-1 text-[30px] font-semibold leading-[36px] tracking-[-.04em] max-[740px]:mb-0 max-[740px]:text-[26px] max-[740px]:leading-[44px]">
            Register a VPS
          </h1>
          <p className="text-[13px]">
            Register an existing Linux server before verifying its identity or configuring its runtime.
          </p>
        </div>
      </header>
      {error && (
        <p className={alertClassName("error")} role="alert">
          {error}
        </p>
      )}
      {sampleMode && (
        <p className={noticeClassName()} role="status">
          The sample workspace is read only. Server registration is disabled in this preview.
        </p>
      )}
      {!canManage && (
        <p className={noticeClassName()}>Organization administrators can register customer servers.</p>
      )}
      <div className="grid min-w-0 grid-cols-[minmax(0,2fr)_minmax(250px,0.98fr)] items-start gap-6 max-[900px]:grid-cols-1">
        <section
          className="grid min-w-0 content-start gap-0 rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4"
          aria-labelledby="server-identity-heading"
        >
          <header>
            <h2 className="mb-0 text-[18px] font-semibold leading-[1.35]" id="server-identity-heading">
              Server identity
            </h2>
            <p className="mt-2 text-[13px] leading-[1.35] text-ownlayer-muted">
              Use a dedicated non-root SSH identity.
            </p>
          </header>
          <form
            className="mt-[18px] grid min-w-0 grid-cols-2 gap-4 max-[600px]:grid-cols-1 max-[600px]:gap-[14px]"
            onSubmit={submit}
          >
            <label className="grid min-w-0 gap-1.5 text-[13px] font-medium leading-[1.35]">
              Server name
              <input
                className="min-h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 py-2.5 text-[14px] font-normal text-ownlayer-text"
                required
                maxLength={100}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Development VPS"
                disabled={!canManage || sampleMode || busy}
              />
            </label>
            <label className="grid min-w-0 gap-1.5 text-[13px] font-medium leading-[1.35]">
              Hostname
              <input
                className="min-h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 py-2.5 text-[14px] font-normal text-ownlayer-text"
                required
                maxLength={253}
                autoComplete="url"
                value={hostname}
                onChange={(event) => setHostname(event.target.value)}
                placeholder="dev-vps.example.com"
                disabled={!canManage || sampleMode || busy}
              />
            </label>
            <label className="grid min-w-0 gap-1.5 text-[13px] font-medium leading-[1.35]">
              SSH port
              <input
                className="min-h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 py-2.5 text-[14px] font-normal text-ownlayer-text"
                required
                type="number"
                min={1}
                max={65535}
                value={port}
                onChange={(event) => setPort(event.target.value)}
                disabled={!canManage || sampleMode || busy}
              />
              <small className="text-[12px] leading-[1.35] font-normal text-ownlayer-muted">Default 22</small>
            </label>
            <label className="grid min-w-0 gap-1.5 text-[13px] font-medium leading-[1.35]">
              SSH username
              <input
                className="min-h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 py-2.5 text-[14px] font-normal text-ownlayer-text"
                required
                maxLength={32}
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="ownlayer-admin"
                disabled={!canManage || sampleMode || busy}
              />
              <small className="text-[12px] leading-[1.35] font-normal text-ownlayer-muted">
                Root login is not accepted.
              </small>
            </label>
            <label className="col-span-full grid min-w-0 gap-1.5 text-[13px] font-medium leading-[1.35] max-[600px]:col-span-1">
              Host key fingerprint
              <input
                className="min-h-[42px] w-full rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 py-2.5 text-[14px] font-normal text-ownlayer-text"
                required
                pattern="SHA256:[A-Za-z0-9+/]{43}"
                title="Use the SHA256 fingerprint reported by your SSH host key scan."
                placeholder="SHA256:…"
                value={fingerprint}
                onChange={(event) => setFingerprint(event.target.value)}
                disabled={!canManage || sampleMode || busy}
              />
              <small className="text-[12px] leading-[1.35] font-normal text-ownlayer-muted">
                Confirm independently before registration.
              </small>
            </label>
            <label className="col-span-full grid min-w-0 gap-1.5 text-[13px] font-medium leading-[1.35] max-[600px]:col-span-1">
              SSH private key
              <textarea
                className="min-h-[42px] w-full resize-y rounded-[7px] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 py-2.5 font-mono text-[14px] font-normal text-ownlayer-text"
                required
                maxLength={16384}
                autoComplete="off"
                spellCheck={false}
                value={privateKey}
                onChange={(event) => setPrivateKey(event.target.value)}
                rows={1}
                disabled={!canManage || sampleMode || busy}
              />
              <small className="text-[12px] leading-[1.35] font-normal text-ownlayer-muted">
                Submitted once; cleared from the browser form.
              </small>
            </label>
            <div className="col-span-full flex flex-wrap items-center gap-2 border-t border-ownlayer-border pt-4 max-[600px]:col-span-1">
              <button
                className={buttonClassName("primary", "w-[180px] max-[600px]:w-auto")}
                disabled={!canManage || sampleMode || busy || !ready}
              >
                {busy ? "Registering…" : "Register server"}
              </button>
              <Link
                className={buttonClassName("secondary", "w-[106px] max-[600px]:w-auto")}
                href={`/dashboard/projects/${project?.project_id}/infrastructure`}
              >
                Cancel
              </Link>
            </div>
          </form>
        </section>
        <aside className="grid min-w-0 gap-4">
          <section
            className="grid min-w-0 content-start gap-[14px] rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4"
            aria-labelledby="verification-sequence-heading"
          >
            <h2 className="mb-0 text-[18px] font-semibold leading-[1.35]" id="verification-sequence-heading">
              Verification sequence
            </h2>
            <p className="mb-[-14px] border-b border-ownlayer-border pb-3 text-[13px] leading-[1.35] text-ownlayer-muted">
              Registration alone does not grant deployment readiness.
            </p>
            <ol className="m-0 grid min-w-0 list-none gap-0 p-0">
              <li className="grid min-w-0 gap-1 border-b border-ownlayer-border py-0 pb-[14px] text-[14px] font-medium leading-[1.35] last:border-0 last:pb-0">
                <small className="text-[12px] font-normal text-ownlayer-muted">1 · Register</small>
                <span>Record server identity</span>
              </li>
              <li className="grid min-w-0 gap-1 border-b border-ownlayer-border py-[14px] text-[14px] font-medium leading-[1.35] last:border-0 last:pb-0">
                <small className="text-[12px] font-normal text-ownlayer-muted">2 · Verify</small>
                <span>Check host fingerprint and prerequisites</span>
              </li>
              <li className="grid min-w-0 gap-1 border-b border-ownlayer-border py-[14px] text-[14px] font-medium leading-[1.35] last:border-0 last:pb-0">
                <small className="text-[12px] font-normal text-ownlayer-muted">3 · Configure</small>
                <span>Prepare runtime after verification</span>
              </li>
            </ol>
          </section>
          <section className="rounded-[12px] border border-ownlayer-border bg-ownlayer-surface p-6 max-[600px]:p-4">
            <div className="rounded-[8px] bg-ownlayer-warning-subtle p-[14px] text-[13px] leading-[1.35] text-ownlayer-text">
              <strong className="text-ownlayer-warning">Never expose private keys</strong>
              <p className="mt-1.5">Do not include SSH credentials in operation logs or saved form values.</p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
