"use client";

import { buttonClassName } from "@/components/ui/button";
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
    <section
      className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none m-0 min-w-0 p-5"
      aria-labelledby="account-profile-heading"
    >
      <div className="flex items-center justify-between gap-3 mb-[17px]">
        <div>
          <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
            YOUR ACCOUNT
          </div>
          <h2 className="m-0" id="account-profile-heading">
            Profile
          </h2>
        </div>
      </div>
      {(error || notice) && (
        <p
          className={`mb-3 rounded-md p-3 text-xs ${error ? "bg-ownlayer-danger-subtle text-ownlayer-danger" : "bg-ownlayer-success-subtle text-ownlayer-success"}`}
          role={error ? "alert" : "status"}
        >
          {error || notice}
        </p>
      )}
      {loading ? (
        <p className="text-[11px] text-ownlayer-muted" role="status">
          Loading profile…
        </p>
      ) : (
        <form className="grid min-w-0 gap-3" onSubmit={saveProfile}>
          <label className="grid min-w-0 gap-1.5 text-[11px]">
            Username
            <input value={profile?.username ?? userName} readOnly />
          </label>
          <label className="grid min-w-0 gap-1.5 text-[11px]">
            Display name
            <input
              value={displayName}
              maxLength={100}
              onChange={(event) => setDisplayName(event.target.value)}
              autoComplete="name"
              disabled={busy}
            />
          </label>
          <button className={buttonClassName("primary", "justify-self-start")} disabled={busy || !profile}>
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
