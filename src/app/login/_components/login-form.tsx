"use client";

import { buttonClassName } from "@/components/ui/button";
import { type FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { beginSessionTransition, setSession } from "@/lib/api/client";
import { getBrowserSession, login } from "@/lib/api/identity";
import { AccountEntryLayout } from "@/components/layout/account-entry-layout";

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
    <AccountEntryLayout
      breadcrumb="Account / Sign in"
      contextLabel="ACCOUNT"
      contextTitle="Your account"
      contextDescription="Use your Ownlayer credentials to sign in. GitHub authorization happens inside a project."
      contextNote="GitHub is not used as social login."
      showThemeToggle
      sectionLabelledBy="login-title"
    >
      <h1 id="login-title" className="mb-2 text-[28px] font-semibold tracking-[-0.04em]">
        Sign in to Ownlayer
      </h1>
      <p className="mb-6 text-sm text-ownlayer-muted">Use your Ownlayer account to manage your projects.</p>
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-md border border-ownlayer-danger/45 bg-ownlayer-danger/10 p-3 text-[13px] text-ownlayer-danger"
        >
          {error}
        </p>
      )}
      <form onSubmit={submit} className="grid min-w-0 max-w-[482px] gap-4 max-[800px]:max-w-none">
        <label htmlFor="username" className="grid min-w-0 gap-1.5 text-xs font-medium">
          Username
          <input
            id="username"
            className="box-border h-10 w-full max-w-[310px] rounded-lg px-3 py-2 text-sm"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
          />
          <span className="text-xs font-normal text-ownlayer-muted">Your invitation username</span>
        </label>
        <label htmlFor="password" className="grid min-w-0 gap-1.5 text-xs font-medium">
          Password
          <input
            id="password"
            type="password"
            className="box-border h-10 w-full max-w-[310px] rounded-lg px-3 py-2 text-sm"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <span className="text-xs font-normal text-ownlayer-muted">Enter your password</span>
        </label>
        <div className="mt-1 flex flex-wrap items-center gap-3 max-[520px]:flex-col max-[520px]:items-stretch">
          <button
            className={buttonClassName(
              "primary",
              "min-h-11 w-[min(280px,100%)] border-ownlayer-brand bg-ownlayer-brand text-ownlayer-brand-on hover:enabled:border-ownlayer-brand-hover hover:enabled:bg-ownlayer-brand-hover max-[520px]:w-full",
            )}
            disabled={busy}
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <Link
            className={buttonClassName("secondary", "min-w-[190px] max-[520px]:w-full")}
            href="/accept-invitation"
          >
            Accept invitation
          </Link>
        </div>
      </form>
      <p className="mt-[18px] text-xs text-ownlayer-muted">Access is invitation-only during beta.</p>
      {process.env.NODE_ENV === "development" && (
        <p className="mt-[18px] border-t border-ownlayer-border pt-4 text-xs text-ownlayer-muted [&_a]:text-ownlayer-brand">
          Developing locally?{" "}
          <Link href="/dashboard/projects/sample-project?sample=1">Enter sample workspace</Link>
        </p>
      )}
    </AccountEntryLayout>
  );
}
