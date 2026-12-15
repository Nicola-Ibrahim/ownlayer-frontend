"use client";
import styles from "./login-presentation.module.css";
import { type FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useRouter, useSearchParams } from "next/navigation";
import { beginSessionTransition, setSession } from "@/lib/api/client";
import { getBrowserSession, login } from "@/lib/api/identity";

function safeNext(value: string | null) {
  return value && /^\/dashboard(?:\/|\?|$)/i.test(value) && !value.startsWith("//") && !value.includes("\\")
    ? value
    : "/dashboard/projects";
}

export default function LoginForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const search = useSearchParams();

  useEffect(() => {
    let active = true;
    void getBrowserSession()
      .then(() => {
        if (active) router.replace(safeNext(search.get("next")));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [router, search]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    beginSessionTransition();
    try {
      const envelope = await login(username, password);
      setSession(envelope);
      router.replace(safeNext(search.get("next")));
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign in failed");
    } finally {
      setPassword("");
      setBusy(false);
    }
  }

  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <Link className={styles.wordmark} href="/" aria-label="Ownlayer home">
          ownlayer
        </Link>
        <span className={styles.breadcrumb}>Account / Sign in</span>
        <ThemeToggle />
      </header>
      <div className={styles.content}>
        <section className={styles.card} aria-labelledby="login-title">
          <h1 id="login-title">Sign in to Ownlayer</h1>
          <p className={styles.intro}>Use your Ownlayer account to manage your projects.</p>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          <form onSubmit={submit} className={styles.form}>
            <label htmlFor="username">
              Username
              <input
                id="username"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
              />
              <span className={styles.fieldHint}>Your invitation username</span>
            </label>
            <label htmlFor="password">
              Password
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <span className={styles.fieldHint}>Enter your password</span>
            </label>
            <div className={styles.actions}>
              <button className={`primary-button ${styles.submitButton}`} disabled={busy}>
                {busy ? "Signing in…" : "Sign in"}
              </button>
              <Link className={`secondary-button ${styles.inviteButton}`} href="/accept-invitation">
                Accept invitation
              </Link>
            </div>
          </form>
          <p className={styles.footnote}>Access is invitation-only during beta.</p>
          {process.env.NODE_ENV === "development" && (
            <p className={styles.sampleEntry}>
              Developing locally?{" "}
              <Link href="/dashboard/projects/sample-project?sample=1">Enter sample workspace</Link>
            </p>
          )}
        </section>
        <aside className={styles.context}>
          <p className={styles.contextLabel}>ACCOUNT</p>
          <h2>Your account</h2>
          <p>Use your Ownlayer credentials to sign in. GitHub authorization happens inside a project.</p>
          <p className={styles.contextNote}>GitHub is not used as social login.</p>
        </aside>
      </div>
    </main>
  );
}
