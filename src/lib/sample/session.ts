import { SAMPLE_MODE_KEY } from "@/lib/sample/fixtures";

export function isSampleWorkspaceEnabled() {
  return (
    process.env.NODE_ENV === "development" &&
    typeof window !== "undefined" &&
    (new URLSearchParams(window.location.search).get("sample") === "1" ||
      window.sessionStorage.getItem(SAMPLE_MODE_KEY) === "enabled")
  );
}
