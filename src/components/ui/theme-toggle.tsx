"use client";
import { Icon } from "@/components/ui/icon";
import { useTheme } from "@/providers/theme-provider";
export function ThemeToggle({
  labelled = false,
  compact = false,
}: {
  labelled?: boolean;
  compact?: boolean;
}) {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      className={`theme-toggle ${labelled ? "theme-toggle-labelled" : ""} ${compact ? "theme-toggle-compact" : ""}`}
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
      title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
    >
      {labelled ? (
        <>
          <span className="theme-toggle-desktop">
            <span className={theme === "light" ? "theme-current" : ""}>Light</span>
            <span aria-hidden="true">/</span>
            <span className={theme === "dark" ? "theme-current" : ""}>Dark</span>
          </span>
          {compact && <span className="theme-toggle-mobile">{theme === "dark" ? "Light" : "Dark"}</span>}
        </>
      ) : (
        <Icon name={theme === "dark" ? "sun" : "moon"} />
      )}
    </button>
  );
}
