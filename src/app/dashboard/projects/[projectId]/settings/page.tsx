import { ProjectSettings } from "@/app/dashboard/projects/[projectId]/settings/_components/project-settings";

export default async function ProjectSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const initialTab = tab === "members" || tab === "environments" ? tab : "general";
  return <ProjectSettings initialTab={initialTab} />;
}
