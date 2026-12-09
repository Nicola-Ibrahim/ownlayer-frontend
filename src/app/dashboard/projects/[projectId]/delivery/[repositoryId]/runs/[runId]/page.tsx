import { WorkflowRunDetail } from "@/features/workspace/workflow-run-detail";

export default async function WorkflowRunPage({ params }: { params: Promise<{ repositoryId: string; runId: string }> }) {
  const { repositoryId, runId } = await params;
  return <WorkflowRunDetail repositoryId={repositoryId} runId={runId} />;
}
