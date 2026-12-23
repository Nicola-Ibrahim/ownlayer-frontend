export function requiresCsrfToken(method: string, suffix: string): boolean {
  const mutating = method !== "GET";
  const csrfBootstrap = method === "POST" && suffix === "me/browser/csrf";
  const publicBetaInvitationAcceptance = method === "POST" && suffix === "auth/beta-invitations/accept";
  return mutating && suffix !== "auth/login" && !csrfBootstrap && !publicBetaInvitationAcceptance;
}

export function isEventStreamRequest(method: string, suffix: string): boolean {
  if (method !== "GET") return false;
  return (
    /^projects\/[^/]+\/(?:resource-operations|source-preparations|environment-instances)\/[^/]+\/events$/.test(
      suffix,
    ) ||
    /^projects\/[^/]+\/(?:builds|deployments)\/[^/]+\/events$/.test(suffix) ||
    /^organizations\/[^/]+\/servers\/[^/]+\/(?:verification|configuration)\/events$/.test(suffix) ||
    /^organizations\/[^/]+\/terraform-stacks\/[^/]+\/runs\/[^/]+\/events$/.test(suffix)
  );
}
