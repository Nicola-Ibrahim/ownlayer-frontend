"use client";
import { FormEvent, useEffect, useRef, useState } from "react";
import {
  changePassword as submitPasswordChange,
  listBrowserSessions,
  listProjectMembers,
  logoutAllSessions,
  removeProjectMember,
  revokeBrowserSession,
  setProjectMemberRole,
} from "@/lib/api/identity";
import type { BrowserSession, ProjectMember } from "@/lib/api/identity";
import { useConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { apiGeneration, isApiGenerationCurrent, isStaleRequest } from "@/lib/api/client";
import { PasswordChangeForm } from "./password-change-form";
import { SessionManagement } from "./session-management";
import { ProjectMembershipManagement } from "./project-membership-management";
import { getProjectRole } from "@/lib/project-access";
type Principal = {
  user_id: string;
  user_name: string;
  session_id: string;
  role?: string | null;
  memberships: {
    project_id: string;
    project_name: string;
    role: string;
  }[];
};
type Project = {
  project_id: string;
  name: string;
} | null;
export default function IdentityAdministration({
  principal,
  project,
  onSessionEnded,
  onIdentityChanged,
  section = "all",
}: {
  principal: Principal;
  project: Project;
  onSessionEnded: () => void;
  onIdentityChanged: () => Promise<void>;
  section?: "all" | "account" | "members" | "sessions" | "password";
}) {
  const [sessions, setSessions] = useState<BrowserSession[]>([]);
  const [sessionsCursor, setSessionsCursor] = useState<string | null>(null);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [membersLoadRefing, setMembersLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [existingUserId, setExistingUserId] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<"admin" | "developer">("developer");
  const mountedRef = useRef(true);
  const mutationLockRef = useRef<symbol | null>(null);
  const sessionsLoadRef = useRef(0);
  const membersLoadRef = useRef(0);
  const currentProjectId = project?.project_id;
  const { confirm, confirmationDialog } = useConfirmationDialog();
  const currentRole = getProjectRole(project?.project_id, principal);
  const isProjectAdmin = currentRole === "admin";
  const controlsDisabled = busy;
  function beginMutation() {
    if (mutationLockRef.current !== null) return null;
    const owner = Symbol("identity-mutation");
    mutationLockRef.current = owner;
    setBusy(true);
    return owner;
  }
  function endMutation(owner: symbol) {
    if (mutationLockRef.current !== owner) return;
    mutationLockRef.current = null;
    setBusy(false);
  }
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  useEffect(() => {
    if (section === "members" || section === "password") {
      queueMicrotask(() => {
        setSessionLoading(false);
        setSessions([]);
        setSessionsCursor(null);
      });
      return;
    }
    let active = true;
    let stale = false;
    const generation = apiGeneration();
    const sequence = ++sessionsLoadRef.current;
    queueMicrotask(() => {
      if (active) {
        setSessionLoading(true);
        setError("");
      }
    });
    void listBrowserSessions()
      .then(({ items: rows, next_cursor }) => {
        if (!isApiGenerationCurrent(generation)) {
          stale = true;
          return;
        }
        if (active && sessionsLoadRef.current === sequence) {
          setSessions(rows);
          setSessionsCursor(next_cursor);
        }
      })
      .catch((cause: unknown) => {
        if (isStaleRequest(cause) || !isApiGenerationCurrent(generation)) {
          stale = true;
          return;
        }
        if (active && sessionsLoadRef.current === sequence)
          setError(messageOf(cause, "Could not load active sessions"));
      })
      .finally(() => {
        if (active && sessionsLoadRef.current === sequence && !stale && isApiGenerationCurrent(generation))
          setSessionLoading(false);
      });
    return () => {
      active = false;
    };
  }, [principal.session_id, section]);
  useEffect(() => {
    if (section === "account" || section === "password" || section === "sessions") {
      queueMicrotask(() => {
        setMembers([]);
        setMembersLoading(false);
      });
      return;
    }
    if (!currentProjectId || !isProjectAdmin) {
      queueMicrotask(() => {
        setMembers([]);
        setMembersLoading(false);
      });
      return;
    }
    let active = true;
    let stale = false;
    const generation = apiGeneration();
    const sequence = ++membersLoadRef.current;
    queueMicrotask(() => {
      if (active) setMembersLoading(true);
    });
    void listProjectMembers(currentProjectId)
      .then((rows) => {
        if (!isApiGenerationCurrent(generation)) {
          stale = true;
          return;
        }
        if (active && membersLoadRef.current === sequence) setMembers(rows);
      })
      .catch((cause: unknown) => {
        if (isStaleRequest(cause) || !isApiGenerationCurrent(generation)) {
          stale = true;
          return;
        }
        if (active && membersLoadRef.current === sequence)
          setError(messageOf(cause, "Could not load project members"));
      })
      .finally(() => {
        if (active && membersLoadRef.current === sequence && !stale && isApiGenerationCurrent(generation))
          setMembersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentProjectId, isProjectAdmin, section]);
  async function reloadSessions(): Promise<boolean> {
    const generation = apiGeneration();
    let rows: BrowserSession[];
    let nextCursor: string | null;
    try {
      const page = await listBrowserSessions();
      rows = page.items;
      nextCursor = page.next_cursor;
    } catch (cause) {
      if (!isApiGenerationCurrent(generation) || isStaleRequest(cause)) return false;
      throw cause;
    }
    if (!isApiGenerationCurrent(generation)) return false;
    setSessions(rows);
    setSessionsCursor(nextCursor);
    return true;
  }
  async function loadMoreSessions() {
    if (!sessionsCursor) return;
    const generation = apiGeneration();
    try {
      const page = await listBrowserSessions(sessionsCursor);
      if (!isApiGenerationCurrent(generation)) return;
      setSessions((current) => [
        ...current,
        ...page.items.filter((item) => !current.some((existing) => existing.session_id === item.session_id)),
      ]);
      setSessionsCursor(page.next_cursor);
    } catch (cause) {
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setError(messageOf(cause, "Could not load more sessions"));
    }
  }
  async function reloadMembers(): Promise<boolean> {
    if (!project || !currentProjectId) return false;
    const generation = apiGeneration();
    let rows: ProjectMember[];
    try {
      rows = await listProjectMembers(currentProjectId);
    } catch (cause) {
      if (!isApiGenerationCurrent(generation) || isStaleRequest(cause)) return false;
      throw cause;
    }
    if (!isApiGenerationCurrent(generation)) return false;
    if (mountedRef.current) setMembers(rows);
    return true;
  }
  async function revokeSession(session: BrowserSession) {
    const current = session.current || session.session_id === principal.session_id;
    const accepted = await confirm({
      title: current ? "End your current session?" : "Revoke this browser session?",
      description: current ? "You will need to sign in again." : "This device will need to sign in again.",
      confirmLabel: current ? "End session" : "Revoke session",
      tone: "danger",
    });
    if (!accepted) return;
    const generation = apiGeneration();
    const owner = beginMutation();
    if (!owner) return;
    setError("");
    setNotice("");
    try {
      await revokeBrowserSession(session.session_id);
      if (!isApiGenerationCurrent(generation)) return;
      if (current) onSessionEnded();
      else {
        const updated = await reloadSessions();
        if (updated && isApiGenerationCurrent(generation)) setNotice("Session revoked.");
      }
    } catch (cause) {
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setError(messageOf(cause, "Could not revoke the session"));
    } finally {
      endMutation(owner);
    }
  }
  async function revokeAllSessions() {
    if (mutationLockRef.current !== null) return;
    if (
      !(await confirm({
        title: "Sign out every active session?",
        description: "This includes your current session. You will need to sign in again.",
        confirmLabel: "Sign out all sessions",
        tone: "danger",
      }))
    )
      return;
    const owner = beginMutation();
    if (!owner) return;
    const generation = apiGeneration();
    setError("");
    setNotice("");
    try {
      await logoutAllSessions();
      if (!isApiGenerationCurrent(generation)) return;
      onSessionEnded();
    } catch (cause) {
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setError(messageOf(cause, "Could not sign out all sessions"));
    } finally {
      endMutation(owner);
    }
  }
  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (newPassword.length < 12) {
      setError("Choose a new password with at least 12 characters.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("The new password and confirmation do not match.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      return;
    }
    const owner = beginMutation();
    if (!owner) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      return;
    }
    const generation = apiGeneration();
    try {
      await submitPasswordChange(currentPassword, newPassword);
      if (!isApiGenerationCurrent(generation)) return;
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      onSessionEnded();
    } catch (cause) {
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setError(messageOf(cause, "Could not change password"));
    } finally {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      endMutation(owner);
    }
  }
  async function updateMemberRole(member: ProjectMember, role: "admin" | "developer") {
    if (!project || role === member.role) return;
    const owner = beginMutation();
    if (!owner) return;
    const generation = apiGeneration();
    setError("");
    setNotice("");
    try {
      await setProjectMemberRole(project.project_id, member.user_id, role);
      if (!isApiGenerationCurrent(generation)) return;
      if (!mountedRef.current) return;
      const [memberResult] = await Promise.allSettled([reloadMembers(), onIdentityChanged()]);
      if (!isApiGenerationCurrent(generation)) return;
      if (!mountedRef.current) return;
      if (memberResult.status === "rejected") throw memberResult.reason;
      setNotice(`Updated ${member.username}'s project role.`);
    } catch (cause) {
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setError(messageOf(cause, "Could not update project role"));
    } finally {
      endMutation(owner);
    }
  }
  async function removeMember(member: ProjectMember) {
    if (!project) return;
    if (
      !(await confirm({
        title: `Remove ${member.username} from the project?`,
        description: `Their access to ${project.name} will end.`,
        confirmLabel: "Remove member",
        tone: "danger",
      }))
    )
      return;
    const owner = beginMutation();
    if (!owner) return;
    const generation = apiGeneration();
    setError("");
    setNotice("");
    try {
      await removeProjectMember(project.project_id, member.user_id);
      if (!isApiGenerationCurrent(generation)) return;
      if (!mountedRef.current) return;
      const [memberResult] = await Promise.allSettled([reloadMembers(), onIdentityChanged()]);
      if (!isApiGenerationCurrent(generation)) return;
      if (!mountedRef.current) return;
      if (memberResult.status === "rejected") throw memberResult.reason;
      setNotice(`Removed ${member.username} from the project.`);
    } catch (cause) {
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setError(messageOf(cause, "Could not remove project member"));
    } finally {
      endMutation(owner);
    }
  }
  async function addExistingMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project) return;
    const userId = existingUserId.trim();
    if (!isUuid(userId)) {
      setError("Enter the UUID of an existing internal user.");
      return;
    }
    const owner = beginMutation();
    if (!owner) return;
    const generation = apiGeneration();
    setError("");
    setNotice("");
    try {
      await setProjectMemberRole(project.project_id, userId, newMemberRole);
      if (!isApiGenerationCurrent(generation)) return;
      if (!mountedRef.current) return;
      setExistingUserId("");
      const [memberResult] = await Promise.allSettled([reloadMembers(), onIdentityChanged()]);
      if (!isApiGenerationCurrent(generation)) return;
      if (!mountedRef.current) return;
      if (memberResult.status === "rejected") throw memberResult.reason;
      setNotice("Existing user added to the project.");
    } catch (cause) {
      if (!isStaleRequest(cause) && isApiGenerationCurrent(generation))
        setError(messageOf(cause, "Could not add project member"));
    } finally {
      endMutation(owner);
    }
  }
  return (
    <section
      className="mt-0 min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface p-5 shadow-none"
      aria-labelledby="identity-heading"
    >
      {confirmationDialog}
      {section !== "members" && (
        <div className="flex items-center justify-between gap-3 mb-[17px]">
          <div>
            <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
              ACCOUNT & ACCESS
            </div>
            <h2 className="m-0" id="identity-heading">
              {section === "sessions"
                ? "Active sessions"
                : section === "password"
                  ? "Change password"
                  : "Identity administration"}
            </h2>
          </div>
        </div>
      )}
      {(error || notice) && (
        <div
          className={`rounded-md p-3 text-xs ${error ? "bg-ownlayer-danger-subtle text-ownlayer-danger" : "bg-ownlayer-success-subtle text-ownlayer-success"}`}
          role={error ? "alert" : "status"}
        >
          {error || notice}
        </div>
      )}
      <div className="grid min-w-0 grid-cols-1 gap-[18px]">
        {(section === "all" || section === "account" || section === "sessions") && (
          <div className="min-w-0">
            {(section === "all" || section === "account") && (
              <section className="mb-4 flex items-start justify-between gap-3" aria-label="Account identity">
                <div>
                  <h3 className="mb-1.5 text-[15px]">{principal.user_name}</h3>
                  <p className="m-0 text-[11px] text-ownlayer-muted">
                    Internal account · {principal.user_id}
                  </p>
                  <p className="m-0 text-[11px] text-ownlayer-muted">
                    {project
                      ? `${project.name} · ${currentRole ?? "Project access unavailable"}`
                      : "No project selected"}
                  </p>
                </div>
              </section>
            )}
            <SessionManagement
              sessions={sessions}
              cursor={sessionsCursor}
              loading={sessionLoading}
              busy={busy}
              disabled={controlsDisabled}
              currentSessionId={principal.session_id}
              onRefresh={() =>
                void reloadSessions().catch((cause: unknown) => {
                  if (!isStaleRequest(cause)) setError(messageOf(cause, "Could not refresh sessions"));
                })
              }
              onLoadMore={() => void loadMoreSessions()}
              onRevoke={(session) => void revokeSession(session)}
              onRevokeAll={() => void revokeAllSessions()}
            />
            {section !== "sessions" && (
              <PasswordChangeForm
                currentPassword={currentPassword}
                newPassword={newPassword}
                confirmPassword={confirmPassword}
                disabled={controlsDisabled}
                busy={busy}
                onCurrentPasswordChange={setCurrentPassword}
                onNewPasswordChange={setNewPassword}
                onConfirmPasswordChange={setConfirmPassword}
                onSubmit={changePassword}
              />
            )}
          </div>
        )}

        {section === "password" && (
          <div className="min-w-0">
            <PasswordChangeForm
              currentPassword={currentPassword}
              newPassword={newPassword}
              confirmPassword={confirmPassword}
              disabled={controlsDisabled}
              busy={busy}
              onCurrentPasswordChange={setCurrentPassword}
              onNewPasswordChange={setNewPassword}
              onConfirmPasswordChange={setConfirmPassword}
              onSubmit={changePassword}
            />
          </div>
        )}

        {(section === "all" || section === "members") && (
          <div className="min-w-0">
            <ProjectMembershipManagement
              project={project}
              currentRole={currentRole}
              isProjectAdmin={isProjectAdmin}
              members={members}
              loading={membersLoadRefing}
              disabled={controlsDisabled}
              busy={busy}
              existingUserId={existingUserId}
              newMemberRole={newMemberRole}
              onRoleChange={(member, role) => void updateMemberRole(member, role)}
              onRemove={(member) => void removeMember(member)}
              onUserIdChange={setExistingUserId}
              onMemberRoleChange={setNewMemberRole}
              onAddMember={addExistingMember}
            />
          </div>
        )}
      </div>
    </section>
  );
}
function messageOf(cause: unknown, fallback: string) {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}
function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
