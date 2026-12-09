"use client";
import { useRef, useState, type KeyboardEvent } from "react";
import IdentityAdministration from "./administration";
import { api, apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import { useWorkspace } from "@/features/workspace/session";
import AccountCards from "./account-cards";
export function AccountPage({ members = false }: {
    members?: boolean;
}) {
    const { principal, project, refresh } = useWorkspace();
    const lock = useRef<symbol | null>(null);
    const onBusyChange = () => { };
    const [activeTab, setActiveTab] = useState<"profile" | "sessions" | "tokens" | "security">("profile");
    function moveTab(event: KeyboardEvent<HTMLDivElement>) {
        const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=tab]"));
        const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
        const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (!delta || current < 0) return;
        event.preventDefault();
        const next = tabs[(current + delta + tabs.length) % tabs.length];
        next.focus(); next.click();
    }
    if (!principal)
        return null;
    if (members) return <IdentityAdministration key={`${principal.session_id}:${project?.project_id ?? "none"}`} api={api} principal={principal} project={project} parentBusy={false} mutationLock={lock} isStaleRequest={isStaleRequest} getApiGeneration={apiGeneration} isApiGenerationCurrent={isApiGenerationCurrent} onSessionEnded={message => { void message; const next = `${window.location.pathname}${window.location.search}`; window.location.assign(`/login?next=${encodeURIComponent(next)}`); }} onIdentityChanged={refresh} onMutationBusyChange={onBusyChange} section="members"/>;
    const identitySection = activeTab === "profile" ? "password" : activeTab === "sessions" ? "sessions" : null;
    return <div className="content-wrap"><header className="page-heading"><div><div className="eyebrow">ACCOUNT / IDENTITY</div><h1>My account</h1><p>Manage your personal identity, sessions, API tokens and security history.</p></div></header>
      <div className="tabs account-tabs" role="tablist" aria-label="Account sections" onKeyDown={moveTab}>{([["profile", "Profile"], ["sessions", "Sessions"], ["tokens", "API tokens"], ["security", "Security history"]] as const).map(([id, label]) => <button key={id} type="button" role="tab" id={`account-tab-${id}`} aria-selected={activeTab === id} aria-controls={`account-panel-${id}`} tabIndex={activeTab === id ? 0 : -1} className={activeTab === id ? "active" : ""} onClick={() => setActiveTab(id)}>{label}</button>)}</div>
      <section id={`account-panel-${activeTab}`} role="tabpanel" aria-labelledby={`account-tab-${activeTab}`} className="account-tab-panel">
        {activeTab !== "sessions" && <AccountCards key={`${principal.session_id}:${project?.project_id ?? "none"}`} userId={principal.user_id} userName={principal.user_name} section={activeTab}/>}
        {identitySection && <IdentityAdministration key={`${principal.session_id}:${project?.project_id ?? "none"}:${activeTab}`} api={api} principal={principal} project={project} parentBusy={false} mutationLock={lock} isStaleRequest={isStaleRequest} getApiGeneration={apiGeneration} isApiGenerationCurrent={isApiGenerationCurrent} onSessionEnded={message => { void message; const next = `${window.location.pathname}${window.location.search}`; window.location.assign(`/login?next=${encodeURIComponent(next)}`); }} onIdentityChanged={refresh} onMutationBusyChange={onBusyChange} section={identitySection}/>}
      </section></div>;
}
