import { ProjectRoute } from "@/features/workspace/project-route";
export default async function ProjectPage({ params }: { params: Promise<{ projectId: string; section?: string[] }> }) { const { section } = await params; return <ProjectRoute section={section ?? []} />; }
