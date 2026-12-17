import type { FormEvent } from "react";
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
    <section className="panel">
      <header className="panel-heading">
        <div>
          <div className="eyebrow">REPOSITORY PERMISSIONS</div>
          <h2>Repository members</h2>
          <p>Repository membership is independent of project membership.</p>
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
            <div className="table-scroll">
              <table>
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
                        <span className="tag">{member.role}</span>
                      </td>
                      <td className="repo-member-actions">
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
                          className="secondary-button"
                          disabled={busy}
                          onClick={() => onChangeMember(member)}
                        >
                          Remove access
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty-state">No explicit repository members are listed.</p>
          )}
          <form className="request-form" onSubmit={onAddMember}>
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
            <button className="primary-button" disabled={busy}>
              Grant access
            </button>
          </form>
        </>
      )}
    </section>
  );
}
