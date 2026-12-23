"use client";
import { moveTabWithArrowKeys } from "@/components/ui/tab-keyboard";
import { useState } from "react";
import IdentityAdministration from "@/app/dashboard/_components/identity/administration";
import { useWorkspace } from "@/providers/workspace-provider";
import AccountProfile from "@/app/dashboard/_components/identity/account-profile";

function redirectToLogin() {
  const next = `${window.location.pathname}${window.location.search}`;
  window.location.assign(`/login?next=${encodeURIComponent(next)}`);
}

export function AccountPage({ members = false }: { members?: boolean }) {
  const { principal, project, refresh } = useWorkspace();
  const [activeTab, setActiveTab] = useState<"profile" | "sessions">("profile");

  if (!principal) return null;
  if (members)
    return (
      <div>
        <IdentityAdministration
          key={`${principal.session_id}:${project?.project_id ?? "none"}`}
          principal={principal}
          project={project}
          onSessionEnded={redirectToLogin}
          onIdentityChanged={refresh}
          section="members"
        />
      </div>
    );
  const identitySection = activeTab === "profile" ? "password" : "sessions";
  return (
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10">
      <header className="mb-6 flex items-start justify-between gap-[18px] max-[740px]:flex-wrap [&>div>h1]:mb-[7px] [&>div>h1]:text-[29px] [&>div>h1]:font-semibold [&>div>h1]:leading-[35px] [&>div>p]:m-0 [&>div>p]:max-w-[660px] [&>div>p]:text-[13px] [&>div>p]:text-ownlayer-muted">
        <div>
          <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
            ACCOUNT / IDENTITY
          </div>
          <h1>My account</h1>
          <p>Manage your profile, password and active sessions.</p>
        </div>
      </header>
      <div
        className="my-[18px] mb-[18px] flex gap-5 overflow-x-auto border-b border-ownlayer-border"
        role="tablist"
        aria-label="Account sections"
        onKeyDown={moveTabWithArrowKeys}
      >
        {(
          [
            ["profile", "Profile"],
            ["sessions", "Sessions"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`account-tab-${id}`}
            aria-selected={activeTab === id}
            aria-controls={`account-panel-${id}`}
            tabIndex={activeTab === id ? 0 : -1}
            className="shrink-0 border-0 border-b-2 border-b-transparent bg-transparent px-0 pt-2.5 pb-[11px] text-xs whitespace-nowrap text-ownlayer-muted aria-selected:border-b-ownlayer-brand aria-selected:text-ownlayer-text focus-visible:outline-offset-[-2px]"
            onClick={() => setActiveTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <section id={`account-panel-${activeTab}`} role="tabpanel" aria-labelledby={`account-tab-${activeTab}`}>
        {activeTab === "profile" && <AccountProfile userName={principal.user_name} />}
        {identitySection && (
          <IdentityAdministration
            key={`${principal.session_id}:${project?.project_id ?? "none"}:${activeTab}`}
            principal={principal}
            project={project}
            onSessionEnded={redirectToLogin}
            onIdentityChanged={refresh}
            section={identitySection}
          />
        )}
      </section>
    </div>
  );
}
