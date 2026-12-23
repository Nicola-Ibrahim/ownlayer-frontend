"use client";

import { alertClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import { FormEvent, useEffect, useState } from "react";
import { useWorkspace } from "@/providers/workspace-provider";
import {
  acceptOrganizationInvitation,
  inviteOrganizationMember,
  listMyOrganizationInvitations,
  listOrganizationMembers,
} from "@/lib/api/identity";
import type { OrganizationInvitation, OrganizationMember } from "@/lib/api/identity";
import { sampleOrganizationMembers } from "@/lib/sample/fixtures";
import { isSampleWorkspaceEnabled } from "@/lib/sample/session";

export function OrganizationAccess({ canManageProject }: { canManageProject: boolean }) {
  const { project, organizations, principal, refresh } = useWorkspace();
  const organization = organizations.find((row) => row.organization_id === project?.organization_id);
  const canInvite = organization?.role === "owner" || organization?.role === "admin";
  const sample = isSampleWorkspaceEnabled();
  const [members, setMembers] = useState<OrganizationMember[]>(sample ? sampleOrganizationMembers : []);
  const [invitations, setInvitations] = useState<OrganizationInvitation[]>([]);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState<"admin" | "member">("member");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (sample) return;
    let active = true;
    const orgId = project?.organization_id;
    if (!orgId) return;
    Promise.all([listOrganizationMembers(orgId), listMyOrganizationInvitations()])
      .then(([nextMembers, nextInvitations]) => {
        if (!active) return;
        setMembers(nextMembers);
        setInvitations(nextInvitations);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load organization access");
      });
    return () => {
      active = false;
    };
  }, [project?.organization_id, sample]);

  async function submitInvite(event: FormEvent) {
    event.preventDefault();
    if (!organization || !userId.trim() || sample) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await inviteOrganizationMember(organization.organization_id, userId.trim(), role);
      setNotice("Invitation sent. It expires in seven days.");
      setUserId("");
      setInviteOpen(false);
      setMembers(await listOrganizationMembers(organization.organization_id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to invite this account");
    } finally {
      setBusy(false);
    }
  }

  async function accept(invitationId: string) {
    setBusy(true);
    setError("");
    try {
      await acceptOrganizationInvitation(invitationId);
      setInvitations((current) => current.filter((invitation) => invitation.invitation_id !== invitationId));
      await refresh();
      setNotice("You joined the organization.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to accept invitation");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-w-0 w-full gap-[18px]">
      {error && (
        <p className={alertClassName("error")} role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className={alertClassName("success")} role="status">
          {notice}
        </p>
      )}
      {invitations.length > 0 && (
        <section
          className="rounded-lg border border-ownlayer-border bg-ownlayer-surface p-[18px] max-[640px]:p-[14px]"
          aria-labelledby="pending-invitations-heading"
        >
          <h2 className="mb-3 text-[15px] font-semibold" id="pending-invitations-heading">
            Pending invitations
          </h2>
          {invitations.map((invitation) => (
            <div
              className="flex min-w-0 items-center justify-between gap-[14px] rounded-md border border-ownlayer-border bg-ownlayer-surface-subtle p-[11px_12px] max-[640px]:flex-col max-[640px]:items-start"
              key={invitation.invitation_id}
            >
              <span className="min-w-0 text-xs text-ownlayer-muted">
                {organizations.find((row) => row.organization_id === invitation.organization_id)?.name ??
                  "Organization"}{" "}
                invitation · {invitation.role} · expires{" "}
                {new Date(invitation.expires_at).toLocaleDateString()}
              </span>
              <button
                className={buttonClassName("primary")}
                disabled={busy}
                onClick={() => void accept(invitation.invitation_id)}
              >
                Accept
              </button>
            </div>
          ))}
        </section>
      )}
      <section
        className="rounded-lg border border-ownlayer-border bg-ownlayer-surface p-[18px] max-[640px]:p-[14px]"
        aria-labelledby="organization-members-heading"
      >
        <header className="grid min-w-0 justify-items-start gap-2">
          <h2 className="mb-0 text-[17px] font-semibold" id="organization-members-heading">
            Organization members
          </h2>
          <p className="m-0 text-[13px] leading-[19px] text-ownlayer-muted">
            {organization?.name ?? "Organization"} · {organization?.role ?? "member"} · {members.length}{" "}
            member
            {members.length === 1 ? "" : "s"}
          </p>
          <p className="m-0 text-[13px] leading-[19px] text-ownlayer-muted">
            Project administrators and repository permissions remain distinct.
          </p>
          {canInvite && (
            <button
              className={buttonClassName(
                "primary",
                `w-[170px] ${sample ? "disabled:!border-ownlayer-brand disabled:!bg-ownlayer-brand disabled:!text-ownlayer-brand-on" : ""}`,
              )}
              disabled={sample}
              onClick={() => setInviteOpen((open) => !open)}
            >
              {inviteOpen ? "Close" : "Invite member"}
            </button>
          )}
        </header>
        {members.length > 0 && (
          <details className="mt-4 border-t border-ownlayer-border pt-3">
            <summary className="cursor-pointer text-xs text-ownlayer-text">
              View organization members ({members.length})
            </summary>
            <ul className="mt-3 grid min-w-0 list-none gap-2 p-0">
              {members.map((member) => (
                <li
                  className="flex min-w-0 items-center justify-between gap-[14px] rounded-md border border-ownlayer-border bg-ownlayer-surface-subtle p-[11px_12px] max-[640px]:flex-col max-[640px]:items-start"
                  key={member.user_id}
                >
                  <span className="grid min-w-0 gap-1">
                    <strong className="text-xs text-ownlayer-text">
                      {member.user_id === principal?.user_id
                        ? "You"
                        : `Account ${member.user_id.slice(0, 8)}`}
                    </strong>
                    <small
                      className="[overflow-wrap:anywhere] text-[10px] text-ownlayer-muted"
                      title={member.user_id}
                    >
                      {`Account ID · ${member.user_id.slice(0, 8)}…`}
                    </small>
                  </span>
                  <span className="shrink-0 rounded-full bg-ownlayer-surface-raised px-2 py-1 text-[10px] capitalize text-ownlayer-muted">
                    {member.role}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
        {members.length === 0 && (
          <p className="m-0 mt-4 text-xs leading-[1.55] text-ownlayer-muted">
            No organization members were returned.
          </p>
        )}
        {inviteOpen && canInvite && (
          <form
            className="mt-[18px] grid min-w-0 gap-3 border-t border-ownlayer-border pt-[18px]"
            onSubmit={submitInvite}
          >
            <h3 className="mb-0 text-[13px] font-semibold">Invite an existing Ownlayer account</h3>
            <p className="m-0 text-xs leading-[1.55] text-ownlayer-muted">
              Enter the account ID. The person must already have an active Ownlayer account.
            </p>
            <label className="grid min-w-0 gap-1.5 text-[11px]">
              Account ID
              <input
                className="min-h-10 w-full max-w-[480px] rounded-[var(--radius-sm)] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 py-2 text-[13px] text-ownlayer-text"
                required
                value={userId}
                onChange={(event) => setUserId(event.target.value)}
                autoComplete="off"
              />
            </label>
            <label className="grid min-w-0 gap-1.5 text-[11px]">
              Organization role
              <select
                className="min-h-10 w-full max-w-[480px] rounded-[var(--radius-sm)] border border-ownlayer-border bg-ownlayer-surface-subtle px-3 py-2 text-[13px] text-ownlayer-text"
                value={role}
                onChange={(event) => setRole(event.target.value as "admin" | "member")}
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <button
              className={buttonClassName("primary", "w-fit justify-self-start")}
              disabled={busy || !userId.trim()}
            >
              {busy ? "Sending…" : "Send invitation"}
            </button>
          </form>
        )}
        {sample && (
          <p className="mt-[14px] text-[11px] leading-[1.55] text-ownlayer-muted">
            Sample data · changes are disabled in this preview.
          </p>
        )}
        {!canInvite && (
          <p className="mt-[14px] text-[11px] leading-[1.55] text-ownlayer-muted">
            Only organization owners and admins can invite members.
          </p>
        )}
      </section>
      {!canManageProject && (
        <section
          className="rounded-lg border border-ownlayer-warning/45 bg-ownlayer-warning-subtle p-[18px] max-[640px]:p-[14px]"
          aria-labelledby="permission-required-heading"
        >
          <h2
            className="mb-2 text-[15px] font-semibold text-ownlayer-warning"
            id="permission-required-heading"
          >
            Permission required
          </h2>
          <p className="m-0 text-xs leading-[1.55] text-ownlayer-muted">
            Ask a project administrator for access.
          </p>
        </section>
      )}
      <section
        className="rounded-lg border border-ownlayer-border bg-ownlayer-surface p-[18px] max-[640px]:p-[14px]"
        aria-labelledby="management-handover-heading"
      >
        <h2 className="mb-2 text-[15px] font-semibold" id="management-handover-heading">
          Management disconnection
        </h2>
        <p className="m-0 text-xs leading-[1.55] text-ownlayer-muted">
          Retain your repository, servers, GitHub Actions workflows and persistent data.
        </p>
        <small className="mt-[14px] block text-[11px] leading-[1.5] text-ownlayer-muted">
          Explicit confirmation is required for destructive actions; these actions remain governed by the
          backend.
        </small>
      </section>
    </div>
  );
}
