export type AlertTone = "neutral" | "info" | "success" | "error";

const alertToneClasses: Record<AlertTone, string> = {
  neutral: "text-ownlayer-muted",
  info: "text-ownlayer-muted",
  success: "bg-ownlayer-success-subtle text-ownlayer-success",
  error: "border-ownlayer-danger bg-ownlayer-danger-subtle text-ownlayer-danger",
};

export function alertClassName(tone: AlertTone = "neutral", className = "") {
  return `alert mb-4 flex items-center gap-2.5 rounded-[7px] border border-ownlayer-border bg-ownlayer-surface px-3.5 py-3 text-xs wrap-anywhere ${alertToneClasses[tone]} [&_p]:m-0 [&_p]:flex-1 [&_button]:min-h-[30px] [&_button]:min-w-[30px] [&_button]:bg-transparent [&_button]:px-2 [&_button]:py-1 [&_button]:text-inherit ${tone} ${className}`.trim();
}

export function noticeClassName(className = "") {
  return `notice m-0 mb-4 rounded-[7px] border border-ownlayer-border bg-ownlayer-surface px-3.5 py-3 text-xs text-ownlayer-muted wrap-anywhere ${className}`.trim();
}
