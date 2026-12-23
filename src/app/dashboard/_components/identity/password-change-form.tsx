import { buttonClassName } from "@/components/ui/button";
import type { FormEventHandler } from "react";

export function PasswordChangeForm({
  currentPassword,
  newPassword,
  confirmPassword,
  disabled,
  busy,
  onCurrentPasswordChange,
  onNewPasswordChange,
  onConfirmPasswordChange,
  onSubmit,
}: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  disabled: boolean;
  busy: boolean;
  onCurrentPasswordChange: (value: string) => void;
  onNewPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
}) {
  return (
    <form
      className="mt-[22px] grid min-w-0 gap-[14px] border-t border-ownlayer-border pt-[18px]"
      onSubmit={onSubmit}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="mb-1.5 text-[15px]">Change password</h3>
          <p className="m-0 text-[11px] text-ownlayer-muted">
            Changing it signs out every active session, including this one.
          </p>
        </div>
      </div>
      <label className="grid min-w-0 gap-1.5">
        Current password
        <input
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(event) => onCurrentPasswordChange(event.target.value)}
          required
          disabled={disabled}
        />
      </label>
      <label className="grid min-w-0 gap-1.5">
        New password
        <input
          type="password"
          autoComplete="new-password"
          minLength={12}
          value={newPassword}
          onChange={(event) => onNewPasswordChange(event.target.value)}
          required
          disabled={disabled}
        />
        <small className="text-[11px] text-ownlayer-muted">Use at least 12 characters.</small>
      </label>
      <label className="grid min-w-0 gap-1.5">
        Confirm new password
        <input
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => onConfirmPasswordChange(event.target.value)}
          required
          disabled={disabled}
        />
      </label>
      <button
        className={buttonClassName("primary", "justify-self-start")}
        type="submit"
        disabled={disabled || !currentPassword || !newPassword || !confirmPassword}
      >
        {busy ? "Updating…" : "Change password"}
      </button>
    </form>
  );
}
