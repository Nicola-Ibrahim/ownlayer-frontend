"use client";
import { FormEvent, useEffect, useState } from "react";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import {
  createApiToken,
  getProfile,
  listApiTokens,
  listSecurityHistory,
  revokeApiToken,
  rotateApiToken,
  updateProfile,
} from "@/lib/api/identity";

import type { ApiToken as Token, Profile, SecurityEvent } from "@/lib/api/identity";
const TOKEN_SCOPES = ["catalog:read", "resources:read", "resources:write", "connections:read"] as const;

export default function AccountCards({
  userId,
  userName,
  section = "all",
}: {
  userId: string;
  userName: string;
  section?: "all" | "profile" | "tokens" | "security";
}) {
  const [profile, setProfile] = useState<Profile>({ user_id: userId, user_name: userName, display_name: "" });
  const [history, setHistory] = useState<SecurityEvent[]>([]);
  const [tokens, setTokens] = useState<Token[]>([]);
  const [historyCursor, setHistoryCursor] = useState<string | null>(null);
  const [tokenCursor, setTokenCursor] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [tokenName, setTokenName] = useState("");
  const [scopes, setScopes] = useState<string[]>(["catalog:read", "resources:read"]);
  const [hours, setHours] = useState("24");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const generation = apiGeneration();
    let active = true;
    const load = async () => {
      try {
        const [p, h, t] = await Promise.all([getProfile(), listSecurityHistory(), listApiTokens()]);
        if (!active || !isApiGenerationCurrent(generation)) return;
        setProfile(p);
        setDisplayName(p.display_name ?? "");
        setHistory(h.items);
        setHistoryCursor(h.next_cursor);
        setTokens(t.items);
        setTokenCursor(t.next_cursor);
      } catch (cause) {
        if (active && !isStaleRequest(cause) && isApiGenerationCurrent(generation))
          setError(messageOf(cause, "Could not load account details"));
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    const generation = apiGeneration();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const updated = await updateProfile(displayName.trim() || null);
      if (!isApiGenerationCurrent(generation)) return;
      setProfile(updated);
      setDisplayName(updated.display_name ?? "");
      setNotice("Profile updated.");
    } catch (cause) {
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setError(messageOf(cause, "Could not update profile"));
    } finally {
      if (isApiGenerationCurrent(generation)) setBusy(false);
    }
  }
  async function createToken(event: FormEvent) {
    event.preventDefault();
    const generation = apiGeneration();
    setBusy(true);
    setError("");
    setNotice("");
    setSecret("");
    try {
      const { secret: createdSecret, ...created } = await createApiToken({
        name: tokenName.trim(),
        scopes,
        hours: Number(hours),
      });
      if (!isApiGenerationCurrent(generation)) return;
      setTokens((current) => [created, ...current.filter((token) => token.id !== created.id)]);
      setSecret(createdSecret);
      setNotice("Token created. Copy its secret now; it will not be shown again.");
      setTokenName("");
    } catch (cause) {
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setError(messageOf(cause, "Could not create token"));
    } finally {
      if (isApiGenerationCurrent(generation)) setBusy(false);
    }
  }
  async function rotateToken(token: Token) {
    const generation = apiGeneration();
    setBusy(true);
    setError("");
    setNotice("");
    setSecret("");
    try {
      const { secret: rotatedSecret, ...rotated } = await rotateApiToken(token.id);
      if (!isApiGenerationCurrent(generation)) return;
      setTokens((current) => [
        rotated,
        ...current.filter((item) => item.id !== token.id && item.id !== rotated.id),
      ]);
      setSecret(rotatedSecret);
      setNotice("Token rotated. Copy its new secret now.");
    } catch (cause) {
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setError(messageOf(cause, "Could not rotate token"));
    } finally {
      if (isApiGenerationCurrent(generation)) setBusy(false);
    }
  }
  async function revokeToken(token: Token) {
    const generation = apiGeneration();
    setBusy(true);
    setError("");
    setNotice("");
    setSecret("");
    try {
      await revokeApiToken(token.id);
      if (!isApiGenerationCurrent(generation)) return;
      setTokens((current) => current.filter((item) => item.id !== token.id));
      setNotice("Token revoked.");
    } catch (cause) {
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setError(messageOf(cause, "Could not revoke token"));
    } finally {
      if (isApiGenerationCurrent(generation)) setBusy(false);
    }
  }

  async function loadMoreHistory() {
    if (!historyCursor) return;
    const generation = apiGeneration();
    try {
      const page = await listSecurityHistory(historyCursor);
      if (!isApiGenerationCurrent(generation)) return;
      setHistory((current) => [
        ...current,
        ...page.items.filter((item) => !current.some((existing) => existing.id === item.id)),
      ]);
      setHistoryCursor(page.next_cursor);
    } catch (cause) {
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setError(messageOf(cause, "Could not load more security history"));
    }
  }
  async function loadMoreTokens() {
    if (!tokenCursor) return;
    const generation = apiGeneration();
    try {
      const page = await listApiTokens(tokenCursor);
      if (!isApiGenerationCurrent(generation)) return;
      setTokens((current) => [
        ...current,
        ...page.items.filter((item) => !current.some((existing) => existing.id === item.id)),
      ]);
      setTokenCursor(page.next_cursor);
    } catch (cause) {
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setError(messageOf(cause, "Could not load more tokens"));
    }
  }

  return (
    <div className="account-cards">
      {(error || notice) && (
        <p
          className={`identity-message ${error ? "identity-error" : "identity-success"}`}
          role={error ? "alert" : "status"}
        >
          {error || notice}
        </p>
      )}
      {(section === "all" || section === "profile") && (
        <section className="panel account-card">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">YOUR ACCOUNT</div>
              <h2>Profile</h2>
            </div>
          </div>
          <form className="account-profile-form" onSubmit={saveProfile}>
            <label>
              User name
              <input value={profile.user_name || userName} readOnly />
            </label>
            <label>
              Display name
              <input
                value={displayName}
                maxLength={100}
                onChange={(event) => setDisplayName(event.target.value)}
                autoComplete="name"
              />
            </label>
            <button className="primary-button" disabled={busy}>
              Save profile
            </button>
          </form>
        </section>
      )}
      {(section === "all" || section === "security") && (
        <section className="panel account-card">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">ACCOUNT & ACCESS</div>
              <h2>Security history</h2>
            </div>
          </div>
          {!history.length ? (
            <p className="identity-muted">No security events were returned.</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>Outcome</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((item) => (
                    <tr key={item.id}>
                      <td>{item.action.replaceAll("_", " ")}</td>
                      <td>{item.outcome}</td>
                      <td>
                        <time dateTime={item.created_at}>{formatDate(item.created_at)}</time>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {historyCursor && (
            <button className="secondary-button" type="button" onClick={() => void loadMoreHistory()}>
              Load more history
            </button>
          )}
        </section>
      )}
      {(section === "all" || section === "tokens") && (
        <section className="panel account-card account-token-card">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">PERSONAL ACCESS</div>
              <h2>Personal tokens</h2>
              <p>Create short lived credentials for personal automation.</p>
            </div>
          </div>
          <form className="account-token-form" onSubmit={createToken}>
            <label>
              Name
              <input
                value={tokenName}
                onChange={(event) => setTokenName(event.target.value)}
                required
                maxLength={100}
              />
            </label>
            <fieldset className="account-scope-options">
              <legend>Allowed scopes</legend>
              {TOKEN_SCOPES.map((scope) => (
                <label key={scope}>
                  <input
                    type="checkbox"
                    checked={scopes.includes(scope)}
                    onChange={(event) =>
                      setScopes((current) =>
                        event.target.checked ? [...current, scope] : current.filter((item) => item !== scope),
                      )
                    }
                  />
                  {scope}
                </label>
              ))}
            </fieldset>
            <label>
              Lifetime (hours)
              <input
                type="number"
                value={hours}
                min="1"
                max="720"
                onChange={(event) => setHours(event.target.value)}
                required
              />
            </label>
            <button
              className="primary-button"
              disabled={
                busy ||
                !tokenName.trim() ||
                !scopes.length ||
                !Number.isInteger(Number(hours)) ||
                Number(hours) < 1 ||
                Number(hours) > 720
              }
            >
              Create token
            </button>
          </form>
          {secret && (
            <div className="account-token-secret">
              <strong>Token secret</strong>
              <code>{secret}</code>
              <button className="secondary-button" type="button" onClick={() => setSecret("")}>
                Clear secret
              </button>
            </div>
          )}
          {!tokens.length ? (
            <p className="identity-muted">No personal tokens.</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Scopes</th>
                    <th>Expires</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tokens.map((token) => (
                    <tr key={token.id}>
                      <td>{token.name}</td>
                      <td>{token.scopes.join(", ") || "none"}</td>
                      <td>{formatDate(token.expires_at)}</td>
                      <td>{token.revoked_at ? "Revoked" : "Active"}</td>
                      <td>
                        {!token.revoked_at && (
                          <div className="table-actions">
                            <button
                              className="secondary-button"
                              type="button"
                              onClick={() => void rotateToken(token)}
                              disabled={busy}
                            >
                              Rotate
                            </button>
                            <button
                              className="identity-danger-button"
                              type="button"
                              onClick={() => void revokeToken(token)}
                              disabled={busy}
                            >
                              Revoke
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {tokenCursor && (
            <button className="secondary-button" type="button" onClick={() => void loadMoreTokens()}>
              Load more tokens
            </button>
          )}
        </section>
      )}
    </div>
  );
}
function messageOf(cause: unknown, fallback: string) {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}
function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "unknown"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}
