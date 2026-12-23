import { buttonClassName } from "@/components/ui/button";
import { requestFormClassName } from "@/components/ui/form-layout";
import type { FormEvent } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import type { RepositoryMember } from "@/lib/api/repositories";

export function RepositoryAccessPanel({
  members,
  loading,
  canManageAccess,
  busy,
  newUserId,
  newRole,
  onNewUserIdChange,
  onNewRoleChange,
  onChangeMember,
  onAddMember,
}: {
  members: RepositoryMember[];
  loading: boolean;
  canManageAccess: boolean;
  busy: boolean;
  newUserId: string;
  newRole: "editor" | "viewer";
  onNewUserIdChange: (value: string) => void;
  onNewRoleChange: (role: "editor" | "viewer") => void;
  onChangeMember: (member: RepositoryMember, role?: "editor" | "viewer") => void;
  onAddMember: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5">
      <header className="flex items-center justify-between gap-3 mb-[17px]">
        <div>
          <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
            REPOSITORY PERMISSIONS
          </div>
          <h2 className="m-0">Repository members</h2>
          <p className="m-0 mt-1 text-xs text-ownlayer-muted">
            Repository membership is independent of project membership.
          </p>
        </div>
      </header>
      {!canManageAccess ? (
        <p className="field-hint" role="note">
          Only project administrators can manage repository members.
        </p>
      ) : (
        <>
          {loading ? (
            <p role="status">Loading repository access…</p>
          ) : members.length ? (
            <div className="w-full max-w-full overflow-x-auto overscroll-x-contain">
              <table className="w-full border-collapse text-left whitespace-nowrap [&_th]:border-b [&_th]:border-ownlayer-border [&_th]:bg-ownlayer-surface [&_th]:px-[13px] [&_th]:py-[11px] [&_th]:text-[11px] [&_th]:font-[550] [&_th]:text-ownlayer-muted [&_td]:border-b [&_td]:border-ownlayer-border [&_td]:px-[13px] [&_td]:py-[11px] [&_td]:text-xs [&_tbody_tr:hover_td]:bg-ownlayer-surface-hover/65">
                <thead>
                  <tr>
                    <th>User ID</th>
                    <th>Role</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((member) => (
                    <tr key={member.user_id}>
                      <td className="mono">{member.user_id}</td>
                      <td>
                        <span className="inline-flex items-center gap-[5px] rounded-[5px] border border-ownlayer-border px-[7px] py-[3px] text-[10px] whitespace-nowrap text-ownlayer-muted">
                          {member.role}
                        </span>
                      </td>
                      <td>
                        <div className="flex flex-col items-start gap-2 min-[741px]:flex-row min-[741px]:items-center [&>select]:min-w-[104px]">
                          <select
                            aria-label={`Role for ${member.user_id}`}
                            disabled={busy}
                            value={member.role}
                            onChange={(event) =>
                              onChangeMember(member, event.target.value as "editor" | "viewer")
                            }
                          >
                            <option value="editor">Editor</option>
                            <option value="viewer">Viewer</option>
                          </select>
                          <button
                            className={buttonClassName("secondary")}
                            disabled={busy}
                            onClick={() => onChangeMember(member)}
                          >
                            Remove access
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState>No explicit repository members are listed.</EmptyState>
          )}
          <form className={requestFormClassName()} onSubmit={onAddMember}>
            <h3>Grant repository access</h3>
            <p className="field-hint">
              Enter an existing account&apos;s user ID. Name search and email invitations are unavailable
              here.
            </p>
            <label>
              User ID
              <input
                autoComplete="off"
                value={newUserId}
                onChange={(event) => onNewUserIdChange(event.target.value)}
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                required
              />
            </label>
            <label>
              Repository role
              <select
                value={newRole}
                onChange={(event) => onNewRoleChange(event.target.value as "editor" | "viewer")}
              >
                <option value="viewer">Viewer</option>
                <option value="editor">Editor</option>
              </select>
            </label>
            <button className={buttonClassName("primary")} disabled={busy}>
              Grant access
            </button>
          </form>
        </>
      )}
    </section>
  );
}
