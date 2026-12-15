import { redirect } from "next/navigation";

export default async function GitHubAuthorizationReturn({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ github?: string | string[] }>;
}) {
  const [{ projectId }, query] = await Promise.all([params, searchParams]);
  const authorizationState = Array.isArray(query.github) ? query.github[0] : query.github;
  const status = authorizationState === "cancelled" ? "?github=cancelled" : "";

  redirect(`/dashboard/projects/${encodeURIComponent(projectId)}/integrations${status}`);
}
