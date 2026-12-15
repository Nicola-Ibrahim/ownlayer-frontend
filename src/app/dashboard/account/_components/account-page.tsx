"use client";
import { moveTabWithArrowKeys } from "@/components/ui/tab-keyboard";
import "./account-presentation.module.css";
import { useState } from "react";
import IdentityAdministration from "@/app/dashboard/_components/identity/administration";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import { useWorkspace } from "@/providers/workspace-provider";
import AccountProfile from "@/app/dashboard/_components/identity/account-profile";
export function AccountPage({ members = false }: { members?: boolean }) {
  const { principal, project, refresh } = useWorkspace();
  const onBusyChange = () => {};
  const [activeTab, setActiveTab] = useState<"profile" | "sessions">("profile");

  if (!principal) return null;
  if (members)
    return (
      <div className="account-route">
        <IdentityAdministration
          key={`${principal.session_id}:${project?.project_id ?? "none"}`}
          principal={principal}
          project={project}
          parentBusy={false}
          isStaleRequest={isStaleRequest}
          getApiGeneration={apiGeneration}
          isApiGenerationCurrent={isApiGenerationCurrent}
          onSessionEnded={(message) => {
            void message;
            const next = `${window.location.pathname}${window.location.search}`;
            window.location.assign(`/login?next=${encodeURIComponent(next)}`);
          }}
          onIdentityChanged={refresh}
          onMutationBusyChange={onBusyChange}
          section="members"
        />
      </div>
    );
  const identitySection = activeTab === "profile" ? "password" : "sessions";
  return (
    <div className="content-wrap account-route">
      <header className="page-heading">
        <div>
          <div className="eyebrow">ACCOUNT / IDENTITY</div>
          <h1>My account</h1>
          <p>Manage your profile, password and active sessions.</p>
        </div>
      </header>
      <div
        className="tabs account-tabs"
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
            className={activeTab === id ? "active" : ""}
            onClick={() => setActiveTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <section
        id={`account-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`account-tab-${activeTab}`}
        className="account-tab-panel"
      >
        {activeTab === "profile" && <AccountProfile userName={principal.user_name} />}
        {identitySection && (
          <IdentityAdministration
            key={`${principal.session_id}:${project?.project_id ?? "none"}:${activeTab}`}
            principal={principal}
            project={project}
            parentBusy={false}
            isStaleRequest={isStaleRequest}
            getApiGeneration={apiGeneration}
            isApiGenerationCurrent={isApiGenerationCurrent}
            onSessionEnded={(message) => {
              void message;
              const next = `${window.location.pathname}${window.location.search}`;
              window.location.assign(`/login?next=${encodeURIComponent(next)}`);
            }}
            onIdentityChanged={refresh}
            onMutationBusyChange={onBusyChange}
            section={identitySection}
          />
        )}
      </section>
    </div>
  );
}
