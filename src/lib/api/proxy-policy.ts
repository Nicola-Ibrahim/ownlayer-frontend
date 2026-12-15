export function requiresCsrfToken(method: string, suffix: string): boolean {
  const mutating = method !== "GET";
  const csrfBootstrap = method === "POST" && suffix === "me/browser/csrf";
  const publicBetaInvitationAcceptance = method === "POST" && suffix === "auth/beta-invitations/accept";
  return mutating && suffix !== "auth/login" && !csrfBootstrap && !publicBetaInvitationAcceptance;
}
