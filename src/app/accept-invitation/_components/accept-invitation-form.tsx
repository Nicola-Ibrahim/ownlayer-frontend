"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { acceptBetaInvitation } from "@/lib/api/identity";
import styles from "@/app/login/_components/login-presentation.module.css";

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
    <main className={styles.screen}>
      <header className={styles.header}>
        <Link className={styles.wordmark} href="/" aria-label="Ownlayer home">
          ownlayer
        </Link>
        <span className={styles.breadcrumb}>Account / Invitation</span>
      </header>
      <div className={styles.content}>
        <section className={styles.card} aria-labelledby="invitation-title">
          {accepted ? (
            <>
              <h1 id="invitation-title">Your account is ready</h1>
              <p className={styles.intro} role="status">
                Your invitation has been accepted. Sign in with the username below and your new password.
              </p>
              <p className={styles.fieldHint}>Username: {username}</p>
              <Link className={`primary-button ${styles.submitButton}`} href="/login">
                Back to sign in
              </Link>
            </>
          ) : (
            <>
              <h1 id="invitation-title">Accept your beta invitation</h1>
              <p className={styles.intro}>Set a password for the account associated with your invitation.</p>
              {error && (
                <p className={styles.error} role="alert">
                  {error}
                </p>
              )}
              <form className={styles.form} onSubmit={submit}>
                <label>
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
                  />
                  <span className={styles.fieldHint}>The invitation secret is never displayed.</span>
                </label>
                <label htmlFor="new-password">
                  Password
                  <input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    minLength={12}
                    maxLength={1024}
                    required
                  />
                  <span className={styles.fieldHint}>Choose a password with at least 12 characters.</span>
                </label>
                <div className={styles.actions}>
                  <button
                    className={`primary-button ${styles.submitButton}`}
                    disabled={busy || !invitationChecked || !secret}
                  >
                    {busy ? "Creating account…" : "Create account"}
                  </button>
                  <Link className={`secondary-button ${styles.inviteButton}`} href="/login">
                    Back to sign in
                  </Link>
                </div>
              </form>
            </>
          )}
        </section>
        <aside className={styles.context}>
          <p className={styles.contextLabel}>INVITATION ONLY</p>
          <h2>Private beta access</h2>
          <p>Ownlayer checks that your invitation is valid, unused and unexpired.</p>
          <p className={styles.contextNote}>GitHub authorization happens later, inside a project.</p>
        </aside>
      </div>
    </main>
  );
}
