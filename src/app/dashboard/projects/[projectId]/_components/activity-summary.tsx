import Link from "next/link";
import { useWorkspace } from "@/providers/workspace-provider";

export function ActivitySummary() {
  const { project } = useWorkspace();
  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>Recent activity</h2>
        <Link href={`/dashboard/projects/${project?.project_id ?? ""}/activity`}>View activity →</Link>
      </div>
      <p className="identity-muted">The backend does not currently expose a project activity feed.</p>
    </section>
  );
}
