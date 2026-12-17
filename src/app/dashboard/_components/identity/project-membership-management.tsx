import type { FormEventHandler } from "react";
import type { ProjectMember } from "@/lib/api/identity";

export function ProjectMembershipManagement({
  project,
  currentRole,
  isProjectAdmin,
  members,
  loading,
  disabled,
  busy,
  existingUserId,
  newMemberRole,
  onRoleChange,
  onRemove,
  onUserIdChange,
  onMemberRoleChange,
  onAddMember,
}: {
  project: { project_id: string; name: string } | null;
  currentRole: string | null;
  isProjectAdmin: boolean;
  members: ProjectMember[];
  loading: boolean;
  disabled: boolean;
  busy: boolean;
  existingUserId: string;
  newMemberRole: "admin" | "developer";
  onRoleChange: (member: ProjectMember, role: "admin" | "developer") => void;
  onRemove: (member: ProjectMember) => void;
  onUserIdChange: (value: string) => void;
  onMemberRoleChange: (role: "admin" | "developer") => void;
  onAddMember: FormEventHandler<HTMLFormElement>;
}) {
  return (
    <>
      <div className="identity-subheading">
        <div>
          <h3>Project members</h3>
          <p>
            {project ? `Manage access to ${project.name}.` : "Select a project to manage its membership."}
          </p>
        </div>
      </div>
      {!project ? (
        <p className="identity-muted">No project is selected.</p>
      ) : !isProjectAdmin ? (
        <p className="identity-muted">
          Project administrators can view and change membership. Your project role is{" "}
          {currentRole ?? "unavailable"}.
        </p>
      ) : (
        <>
          {loading ? (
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
                          disabled={disabled || !member.is_active}
                          onChange={(event) =>
                            onRoleChange(member, event.target.value as "admin" | "developer")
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
                          onClick={() => onRemove(member)}
                          disabled={disabled || !member.is_active}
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
          <form className="identity-add-form" onSubmit={onAddMember}>
            <h4>Add an existing internal user</h4>
            <p>
              Users are created by an operator. Enter an existing account UUID; this does not create an
              account.
            </p>
            <label>
              User UUID
              <input
                value={existingUserId}
                onChange={(event) => onUserIdChange(event.target.value)}
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                autoComplete="off"
                spellCheck={false}
                disabled={disabled}
                required
              />
            </label>
            <label>
              Project role
              <select
                value={newMemberRole}
                onChange={(event) => onMemberRoleChange(event.target.value as "admin" | "developer")}
                disabled={disabled}
              >
                <option value="developer">Developer</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <button className="primary-button" type="submit" disabled={disabled || !existingUserId.trim()}>
              {busy ? "Saving…" : "Add existing user"}
            </button>
          </form>
        </>
      )}
    </>
  );
}
