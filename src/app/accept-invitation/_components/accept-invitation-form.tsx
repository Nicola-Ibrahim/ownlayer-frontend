"use client";

import { buttonClassName } from "@/components/ui/button";
import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { acceptBetaInvitation } from "@/lib/api/identity";
import { AccountEntryLayout } from "@/app/login/_components/account-entry-layout";

export default function AcceptInvitationForm() {
  const search = useSearchParams();
  const [secret, setSecret] = useState("");
  const [invitationChecked, setInvitationChecked] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [username, setUsername] = useState("");
  const capturedInvitation = useRef(false);

  useEffect(() => {
    if (capturedInvitation.current) return;
    capturedInvitation.current = true;
    const invitationSecret = search.get("secret") ?? search.get("invitation") ?? search.get("token") ?? "";
    setSecret(invitationSecret);
    setInvitationChecked(true);
    if (invitationSecret) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
  }, [search]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!secret) {
      setError("This invitation link is missing its invitation details.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const account = await acceptBetaInvitation(secret, password);
      setUsername(account.username);
      setPassword("");
      setAccepted(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to accept this invitation");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountEntryLayout
      breadcrumb="Account / Invitation"
      contextLabel="INVITATION ONLY"
      contextTitle="Private beta access"
      contextDescription="Ownlayer checks that your invitation is valid, unused and unexpired."
      contextNote="GitHub authorization happens later, inside a project."
    >
      {accepted ? (
        <>
          <h1 id="invitation-title" className="mb-2 text-[28px] font-semibold tracking-[-0.04em]">
            Your account is ready
          </h1>
          <p className="mb-6 text-sm text-ownlayer-muted" role="status">
            Your invitation has been accepted. Sign in with the username below and your new password.
          </p>
          <p className="text-xs text-ownlayer-muted">Username: {username}</p>
          <Link
            className={buttonClassName(
              "primary",
              "inline-flex min-h-11 w-[min(280px,100%)] border-ownlayer-brand bg-ownlayer-brand text-ownlayer-brand-on hover:border-ownlayer-brand-hover hover:bg-ownlayer-brand-hover max-[520px]:w-full",
            )}
            href="/login"
          >
            Back to sign in
          </Link>
        </>
      ) : (
        <>
          <h1 id="invitation-title" className="mb-2 text-[28px] font-semibold tracking-[-0.04em]">
            Accept your beta invitation
          </h1>
          <p className="mb-6 text-sm text-ownlayer-muted">
            Set a password for the account associated with your invitation.
          </p>
          {error && (
            <p
              className="mb-4 rounded-md border border-ownlayer-danger/45 bg-ownlayer-danger/10 p-3 text-[13px] text-ownlayer-danger"
              role="alert"
            >
              {error}
            </p>
          )}
          <form className="grid min-w-0 max-w-[482px] gap-4 max-[800px]:max-w-none" onSubmit={submit}>
            <label className="grid min-w-0 gap-1.5 text-xs font-medium">
              Invitation
              <input
                value={
                  !invitationChecked
                    ? "Checking invitation link…"
                    : secret
                      ? "Invitation link detected"
                      : "No invitation link detected"
                }
                readOnly
                className="h-10 w-full max-w-[310px] rounded-lg px-3 py-2 text-sm max-[800px]:max-w-none"
              />
              <span className="text-xs font-normal text-ownlayer-muted">
                The invitation secret is never displayed.
              </span>
            </label>
            <label htmlFor="new-password" className="grid min-w-0 gap-1.5 text-xs font-medium">
              Password
              <input
                id="new-password"
                type="password"
                className="h-10 w-full max-w-[310px] rounded-lg px-3 py-2 text-sm max-[800px]:max-w-none"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={12}
                maxLength={1024}
                required
              />
              <span className="text-xs font-normal text-ownlayer-muted">
                Choose a password with at least 12 characters.
              </span>
            </label>
            <div className="mt-1 flex flex-wrap items-center gap-3 max-[520px]:flex-col max-[520px]:items-stretch">
              <button
                className={buttonClassName(
                  "primary",
                  "min-h-11 w-[min(280px,100%)] border-ownlayer-brand bg-ownlayer-brand text-ownlayer-brand-on hover:enabled:border-ownlayer-brand-hover hover:enabled:bg-ownlayer-brand-hover max-[520px]:w-full",
                )}
                disabled={busy || !invitationChecked || !secret}
              >
                {busy ? "Creating account…" : "Create account"}
              </button>
              <Link
                className={buttonClassName("secondary", "min-w-[190px] max-[520px]:w-full")}
                href="/login"
              >
                Back to sign in
              </Link>
            </div>
          </form>
        </>
      )}
    </AccountEntryLayout>
  );
}
