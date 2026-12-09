"use client";
import "./login-presentation.module.css";
import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useRouter, useSearchParams } from "next/navigation";
import { beginSessionTransition, setSession, setActiveProject } from "@/lib/api/client";
import { getBrowserSession, login } from "@/lib/api/identity";
import { listProjects, selectProject } from "@/lib/api/projects";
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
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    beginSessionTransition();
    try {
      const envelope = await login(username, password);
      setSession(envelope);
      const projects = await listProjects();
      const selected =
        projects.find((p) => p.project_id === envelope.principal.project_id) ?? projects[0] ?? null;
      setActiveProject(selected?.project_id ?? null);
      if (selected && selected.project_id !== envelope.principal.project_id) {
        const switched = await selectProject(selected.project_id);
        setSession(switched);
      }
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
    <main className="login-screen">
      <section className="login-card">
        <ThemeToggle />
        <Link className="brand login-brand" href="/">
          <span className="brand-mark">DH</span>
          <span>
            Developers <span className="brand-light">Hub</span>
          </span>
        </Link>
        <div className="login-overline">INTERNAL DEVELOPER PLATFORM</div>
        <h1>Sign in</h1>
        <p className="login-intro">Use your company account to access your authorized project workspaces.</p>
        {error && (
          <p role="alert" className="login-error">
            {error}
          </p>
        )}
        <form onSubmit={submit} className="login-form">
          <label htmlFor="username">
            Username
            <input
              id="username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </label>
          <label htmlFor="password">
            Password
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          <button className="primary-button login-button" disabled={busy}>
            {busy ? "Signing in…" : "Sign in →"}
          </button>
        </form>
        <Link className="secondary-button login-button" href="/preview">
          Explore the full sample workspace →
        </Link>
        <p className="login-footnote">Need access? Contact your platform administrator.</p>
      </section>
    </main>
  );
}
