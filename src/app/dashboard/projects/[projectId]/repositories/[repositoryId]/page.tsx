import { notFound } from "next/navigation";
import { RepositoryDetail } from "@/features/workspace/repository-detail";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export default async function RepositoryPage({ params }: { params: Promise<{ repositoryId: string }> }) {
  const { repositoryId } = await params;
  if (!uuid.test(repositoryId)) notFound();
  return <RepositoryDetail id={repositoryId} />;
}
