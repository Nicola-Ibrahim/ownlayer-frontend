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
  parentBusy,
  isStaleRequest,
  getApiGeneration,
  isApiGenerationCurrent,
  onSessionEnded,
  onIdentityChanged,
  onMutationBusyChange,
  section = "all",
}: {
  principal: Principal;
  project: Project;
  parentBusy: boolean;
  isStaleRequest: (cause: unknown) => boolean;
  getApiGeneration: () => number;
  isApiGenerationCurrent: (generation: number) => boolean;
  onSessionEnded: (message?: string) => void;
  onIdentityChanged: () => Promise<void>;
  onMutationBusyChange: (busy: boolean) => void;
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
  const currentRole = project
    ? (principal.memberships.find((membership) => membership.project_id === project.project_id)?.role ??
      principal.role)
    : null;
  const isProjectAdmin = currentRole === "admin";
  const controlsDisabled = busy || parentBusy;
  function beginMutation() {
    if (parentBusy || mutationLockRef.current !== null) return null;
    const owner = Symbol("identity-mutation");
    mutationLockRef.current = owner;
    onMutationBusyChange(true);
    setBusy(true);
    return owner;
  }
  function endMutation(owner: symbol) {
    if (mutationLockRef.current !== owner) return;
    mutationLockRef.current = null;
    onMutationBusyChange(false);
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
    const generation = getApiGeneration();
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
  }, [principal.session_id, getApiGeneration, isApiGenerationCurrent, isStaleRequest, section]);
  useEffect(() => {
    if (section === "account" || section === "members" || section === "password" || section === "sessions") {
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
    const generation = getApiGeneration();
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
  }, [currentProjectId, isProjectAdmin, getApiGeneration, isApiGenerationCurrent, isStaleRequest, section]);
  async function reloadSessions(): Promise<boolean> {
    const generation = getApiGeneration();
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
    const generation = getApiGeneration();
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
    const generation = getApiGeneration();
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
    const accepted = window.confirm(
      current
        ? "End your current session? You will need to sign in again."
        : "Revoke this browser session? The device will need to sign in again.",
    );
    if (!accepted) return;
    const generation = getApiGeneration();
    const owner = beginMutation();
    if (!owner) return;
    setError("");
    setNotice("");
    try {
      await revokeBrowserSession(session.session_id);
      if (!isApiGenerationCurrent(generation)) return;
      if (current) onSessionEnded("Your session was ended. Sign in again to continue.");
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
    if (
      parentBusy ||
      mutationLockRef.current !== null ||
      !window.confirm("Sign out every active session, including this one? You will need to sign in again.")
    )
      return;
    const owner = beginMutation();
    if (!owner) return;
    const generation = getApiGeneration();
    setError("");
    setNotice("");
    try {
      await logoutAllSessions();
      if (!isApiGenerationCurrent(generation)) return;
      onSessionEnded("All sessions were signed out. Sign in again to continue.");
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
    const generation = getApiGeneration();
    try {
      await submitPasswordChange(currentPassword, newPassword);
      if (!isApiGenerationCurrent(generation)) return;
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      onSessionEnded("Password changed. All sessions were ended; sign in with your new password.");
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
    const generation = getApiGeneration();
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
    if (
      !project ||
      !window.confirm(
        `Remove ${member.username} from ${project.name}? Their access to this project will end.`,
      )
    )
      return;
    const owner = beginMutation();
    if (!owner) return;
    const generation = getApiGeneration();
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
    const generation = getApiGeneration();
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
    <section className="panel identity-panel" aria-labelledby="identity-heading">
      <div className="panel-heading">
        <div>
          <div className="eyebrow">ACCOUNT & ACCESS</div>
          <h2 id="identity-heading">
            {section === "members"
              ? "Project members"
              : section === "sessions"
                ? "Active sessions"
                : section === "password"
                  ? "Change password"
                  : "Identity administration"}
          </h2>
        </div>
      </div>
      {(error || notice) && (
        <div
          className={`identity-message ${error ? "identity-error" : "identity-success"}`}
          role={error ? "alert" : "status"}
        >
          {error || notice}
        </div>
      )}
      <div className="identity-columns">
        {(section === "all" || section === "account" || section === "sessions") && (
          <div className="identity-column">
            {(section === "all" || section === "account") && (
              <section className="identity-subheading" aria-label="Account identity">
                <div>
                  <h3>{principal.user_name}</h3>
                  <p>Internal account · {principal.user_id}</p>
                  <p>{project ? `${project.name} · ${currentRole ?? "developer"}` : "No project selected"}</p>
                </div>
              </section>
            )}
            <div className="identity-subheading">
              <div>
                <h3>Active sessions</h3>
                <p>Review devices that can access your account.</p>
              </div>
              <button
                className="secondary-button"
                type="button"
                onClick={() =>
                  void reloadSessions().catch((cause: unknown) => {
                    if (!isStaleRequest(cause)) setError(messageOf(cause, "Could not refresh sessions"));
                  })
                }
                disabled={parentBusy}
              >
                Refresh
              </button>
            </div>
            {sessionLoading ? (
              <p className="identity-muted">Loading sessions…</p>
            ) : sessions.length === 0 ? (
              <p className="identity-muted">No active sessions were returned.</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Session</th>
                      <th>Last active</th>
                      <th>Idle expiry</th>
                      <th>Absolute expiry</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessions.map((session) => {
                      const current = session.current || session.session_id === principal.session_id;
                      return (
                        <tr key={session.session_id}>
                          <td>
                            {current ? "This browser" : <span className="mono">{session.session_id}</span>}
                          </td>
                          <td>{formatDate(session.last_seen_at)}</td>
                          <td>{formatDate(session.idle_expires_at)}</td>
                          <td>{formatDate(session.absolute_expires_at)}</td>
                          <td>
                            <button
                              className="identity-danger-button"
                              type="button"
                              onClick={() => void revokeSession(session)}
                              disabled={controlsDisabled}
                            >
                              {current ? "End session" : "Revoke"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {sessionsCursor && (
              <button className="secondary-button" type="button" onClick={() => void loadMoreSessions()}>
                Load more sessions
              </button>
            )}
            <button
              className="identity-danger-button identity-revoke-all"
              type="button"
              onClick={() => void revokeAllSessions()}
              disabled={controlsDisabled || sessions.length === 0}
            >
              {busy ? "Working…" : "Sign out all sessions"}
            </button>

            {section !== "sessions" && (
              <form className="identity-password-form" onSubmit={changePassword}>
                <div className="identity-subheading">
                  <div>
                    <h3>Change password</h3>
                    <p>Changing it signs out every active session, including this one.</p>
                  </div>
                </div>
                <label>
                  Current password
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    required
                    disabled={controlsDisabled}
                  />
                </label>
                <label>
                  New password
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={12}
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    required
                    disabled={controlsDisabled}
                  />
                  <small>Use at least 12 characters.</small>
                </label>
                <label>
                  Confirm new password
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    required
                    disabled={controlsDisabled}
                  />
                </label>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={controlsDisabled || !currentPassword || !newPassword || !confirmPassword}
                >
                  {busy ? "Updating…" : "Change password"}
                </button>
              </form>
            )}
          </div>
        )}

        {section === "password" && (
          <div className="identity-column">
            <form className="identity-password-form" onSubmit={changePassword}>
              <div className="identity-subheading">
                <div>
                  <h3>Change password</h3>
                  <p>Changing it signs out every active session, including this one.</p>
                </div>
              </div>
              <label>
                Current password
                <input
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  required
                  disabled={controlsDisabled}
                />
              </label>
              <label>
                New password
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  required
                  disabled={controlsDisabled}
                />
                <small>Use at least 12 characters.</small>
              </label>
              <label>
                Confirm new password
                <input
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                  disabled={controlsDisabled}
                />
              </label>
              <button
                className="primary-button"
                type="submit"
                disabled={controlsDisabled || !currentPassword || !newPassword || !confirmPassword}
              >
                {busy ? "Updating…" : "Change password"}
              </button>
            </form>
          </div>
        )}

        {(section === "all" || section === "members") && (
          <div className="identity-column">
            <div className="identity-subheading">
              <div>
                <h3>Project members</h3>
                <p>
                  {project
                    ? `Manage access to ${project.name}.`
                    : "Select a project to manage its membership."}
                </p>
              </div>
            </div>
            {!project ? (
              <p className="identity-muted">No project is selected.</p>
            ) : !isProjectAdmin ? (
              <p className="identity-muted">
                Project administrators can view and change membership. Your project role is{" "}
                {currentRole ?? "developer"}.
              </p>
            ) : (
              <>
                {membersLoadRefing ? (
                  <p className="identity-muted">Loading project members…</p>
                ) : members.length === 0 ? (
                  <p className="identity-muted">No project members were returned.</p>
                ) : (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>User</th>
                          <th>User ID</th>
                          <th>Role</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {members.map((member) => (
                          <tr key={member.user_id}>
                            <td>{member.username}</td>
                            <td className="mono">{member.user_id}</td>
                            <td>
                              <select
                                aria-label={`Role for ${member.username}`}
                                value={member.role}
                                disabled={controlsDisabled || !member.is_active}
                                onChange={(event) =>
                                  void updateMemberRole(member, event.target.value as "admin" | "developer")
                                }
                              >
                                <option value="developer">Developer</option>
                                <option value="admin">Admin</option>
                              </select>
                            </td>
                            <td>{member.is_active ? "Active" : "Inactive"}</td>
                            <td>
                              <button
                                className="identity-danger-button"
                                type="button"
                                onClick={() => void removeMember(member)}
                                disabled={controlsDisabled || !member.is_active}
                              >
                                Remove
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <form className="identity-add-form" onSubmit={addExistingMember}>
                  <h4>Add an existing internal user</h4>
                  <p>
                    Users are created by an operator. Enter an existing account UUID; this does not create an
                    account.
                  </p>
                  <label>
                    User UUID
                    <input
                      value={existingUserId}
                      onChange={(event) => setExistingUserId(event.target.value)}
                      placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                      autoComplete="off"
                      spellCheck={false}
                      disabled={controlsDisabled}
                      required
                    />
                  </label>
                  <label>
                    Project role
                    <select
                      value={newMemberRole}
                      onChange={(event) => setNewMemberRole(event.target.value as "admin" | "developer")}
                      disabled={controlsDisabled}
                    >
                      <option value="developer">Developer</option>
                      <option value="admin">Admin</option>
                    </select>
                  </label>
                  <button
                    className="primary-button"
                    type="submit"
                    disabled={controlsDisabled || !existingUserId.trim()}
                  >
                    {busy ? "Saving…" : "Add existing user"}
                  </button>
                </form>
              </>
            )}
          </div>
        )}
      </div>
    </section>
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
function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
