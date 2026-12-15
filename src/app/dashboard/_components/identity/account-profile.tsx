"use client";

import { useEffect, useState, type FormEvent } from "react";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import { getProfile, updateProfile, type Profile } from "@/lib/api/identity";

export default function AccountProfile({ userName }: { userName: string }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const generation = apiGeneration();
    let active = true;
    void getProfile()
      .then((current) => {
        if (!active || !isApiGenerationCurrent(generation)) return;
        setProfile(current);
        setDisplayName(current.display_name ?? "");
      })
      .catch((cause: unknown) => {
        if (active && !isStaleRequest(cause) && isApiGenerationCurrent(generation)) {
          setError(messageOf(cause, "Could not load your profile"));
        }
      })
      .finally(() => {
        if (active && isApiGenerationCurrent(generation)) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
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
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation)) {
        setError(messageOf(cause, "Could not update your profile"));
      }
    } finally {
      if (isApiGenerationCurrent(generation)) setBusy(false);
    }
  }

  return (
    <section className="panel account-card" aria-labelledby="account-profile-heading">
      <div className="panel-heading">
        <div>
          <div className="eyebrow">YOUR ACCOUNT</div>
          <h2 id="account-profile-heading">Profile</h2>
        </div>
      </div>
      {(error || notice) && (
        <p
          className={`identity-message ${error ? "identity-error" : "identity-success"}`}
          role={error ? "alert" : "status"}
        >
          {error || notice}
        </p>
      )}
      {loading ? (
        <p className="identity-muted" role="status">
          Loading profile…
        </p>
      ) : (
        <form className="account-profile-form" onSubmit={saveProfile}>
          <label>
            Username
            <input value={profile?.username ?? userName} readOnly />
          </label>
          <label>
            Display name
            <input
              value={displayName}
              maxLength={100}
              onChange={(event) => setDisplayName(event.target.value)}
              autoComplete="name"
              disabled={busy}
            />
          </label>
          <button className="primary-button" disabled={busy || !profile}>
            {busy ? "Saving…" : "Save profile"}
          </button>
        </form>
      )}
    </section>
  );
}

function messageOf(cause: unknown, fallback: string) {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}
