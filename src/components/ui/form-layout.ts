export function requestFormClassName(className = "") {
  return `grid gap-[14px] mt-[14px] [&_label]:grid [&_label]:gap-2 [&_label]:text-xs [&_input]:w-full [&_select]:w-full [&_textarea]:w-full [&_input]:text-xs [&_select]:text-xs [&_textarea]:text-xs ${className}`.trim();
}
