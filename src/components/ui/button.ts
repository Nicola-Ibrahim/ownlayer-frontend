export type ButtonVariant = "primary" | "secondary" | "danger";

const buttonStyles: Record<ButtonVariant, string> = {
  primary:
    "border-ownlayer-brand bg-ownlayer-brand text-ownlayer-brand-on enabled:hover:border-ownlayer-brand-hover enabled:hover:bg-ownlayer-brand-hover disabled:cursor-not-allowed disabled:border-ownlayer-border disabled:bg-ownlayer-surface-hover disabled:text-ownlayer-muted disabled:opacity-100",
  secondary:
    "border-ownlayer-border bg-ownlayer-surface text-ownlayer-text hover:enabled:bg-ownlayer-surface-hover",
  danger:
    "border-ownlayer-danger/25 bg-ownlayer-danger-subtle text-ownlayer-danger hover:enabled:bg-ownlayer-danger-subtle",
};

export function buttonClassName(variant: ButtonVariant, className = "") {
  return `inline-flex min-h-11 items-center justify-center gap-[7px] rounded-lg border px-3 py-2.5 text-sm leading-[1.4] font-[550] whitespace-nowrap ${buttonStyles[variant]} ${variant}-button ${className}`.trim();
}
