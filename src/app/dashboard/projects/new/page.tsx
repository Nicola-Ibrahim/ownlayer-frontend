import { Suspense } from "react";
import { ProjectCreation } from "./_components/project-creation";

export default function NewProjectPage() {
  return (
    <Suspense
      fallback={
        <p
          className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10"
          role="status"
        >
          Loading workspaces…
        </p>
      }
    >
      <ProjectCreation />
    </Suspense>
  );
}
