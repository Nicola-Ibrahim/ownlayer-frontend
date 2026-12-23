import { DeploymentDetail } from "./_components/deployment-detail";

export default async function DeploymentDetailPage({
  params,
}: {
  params: Promise<{ projectId: string; repositoryId: string; deploymentId: string }>;
}) {
  const { projectId, repositoryId, deploymentId } = await params;
  return <DeploymentDetail projectId={projectId} repositoryId={repositoryId} deploymentId={deploymentId} />;
}
