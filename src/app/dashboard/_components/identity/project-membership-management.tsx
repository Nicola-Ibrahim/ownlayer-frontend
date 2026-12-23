import { buttonClassName } from "@/components/ui/button";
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
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="mb-1.5 text-[15px]">Project members</h3>
          <p className="m-0 text-[11px] text-ownlayer-muted">
            {project ? `Manage access to ${project.name}.` : "Select a project to manage its membership."}
          </p>
        </div>
      </div>
      {!project ? (
        <p className="text-[11px] text-ownlayer-muted">No project is selected.</p>
      ) : !isProjectAdmin ? (
        <p className="text-[11px] text-ownlayer-muted">
          Project administrators can view and change membership. Your project role is{" "}
          {currentRole ?? "unavailable"}.
        </p>
      ) : (
        <>
          {loading ? (
            <p className="text-[11px] text-ownlayer-muted">Loading project members…</p>
          ) : members.length === 0 ? (
            <p className="text-[11px] text-ownlayer-muted">No project members were returned.</p>
          ) : (
            <div className="w-full max-w-full overflow-x-auto overscroll-x-contain">
              <table className="w-full border-collapse text-left whitespace-nowrap [&_th]:border-b [&_th]:border-ownlayer-border [&_th]:bg-ownlayer-surface [&_th]:px-[13px] [&_th]:py-[11px] [&_th]:text-[11px] [&_th]:font-[550] [&_th]:text-ownlayer-muted [&_td]:border-b [&_td]:border-ownlayer-border [&_td]:px-[13px] [&_td]:py-[11px] [&_td]:text-xs [&_tbody_tr:hover_td]:bg-ownlayer-surface-hover/65">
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
                          className="rounded border border-ownlayer-danger/35 bg-ownlayer-danger/10 px-2.5 py-2 text-[10px] text-ownlayer-danger hover:bg-ownlayer-danger/15"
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
          <form
            className="mt-[22px] grid min-w-0 gap-[14px] border-t border-ownlayer-border pt-[18px]"
            onSubmit={onAddMember}
          >
            <h4>Add an existing internal user</h4>
            <p>
              Users are created by an operator. Enter an existing account UUID; this does not create an
              account.
            </p>
            <label className="grid min-w-0 gap-1.5">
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
            <label className="grid min-w-0 gap-1.5">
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
            <button
              className={buttonClassName("primary", "justify-self-start")}
              type="submit"
              disabled={disabled || !existingUserId.trim()}
            >
              {busy ? "Saving…" : "Add existing user"}
            </button>
          </form>
        </>
      )}
    </>
  );
}
