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
    <form className="identity-password-form" onSubmit={onSubmit}>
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
          onChange={(event) => onCurrentPasswordChange(event.target.value)}
          required
          disabled={disabled}
        />
      </label>
      <label>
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
        <small>Use at least 12 characters.</small>
      </label>
      <label>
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
        className="primary-button"
        type="submit"
        disabled={disabled || !currentPassword || !newPassword || !confirmPassword}
      >
        {busy ? "Updating…" : "Change password"}
      </button>
    </form>
  );
}
