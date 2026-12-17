import { Suspense } from "react";
import { ProjectCreation } from "./_components/project-creation";

export default function NewProjectPage() {
  return (
    <Suspense
      fallback={
        <p className="content-wrap" role="status">
          Loading workspaces…
        </p>
      }
    >
      <ProjectCreation />
    </Suspense>
  );
}
