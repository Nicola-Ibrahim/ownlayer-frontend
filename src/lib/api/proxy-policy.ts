export function requiresCsrfToken(method: string, suffix: string): boolean {
  const mutating = method !== "GET";
  const csrfBootstrap = method === "POST" && suffix === "me/browser/csrf";
  return mutating && suffix !== "auth/login" && !csrfBootstrap;
}
