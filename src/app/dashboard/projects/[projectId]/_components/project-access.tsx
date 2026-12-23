"use client";

import { alertClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { getProject } from "@/lib/api/projects";
import { useWorkspace } from "@/providers/workspace-provider";

export function ProjectAccess({ children }: { children: React.ReactNode }) {
  const { projectId } = useParams<{ projectId: string }>();
  const { project, projects, loading, transitioning, error, selectProject } = useWorkspace();
  const router = useRouter();
  const [failureState, setFailureState] = useState<{ projectId: string; message: string } | null>(null);
  const routeAvailable = projects.some((item) => item.project_id === projectId);
  const failure =
    !loading && !routeAvailable
      ? "This project is not available to your account."
      : failureState?.projectId === projectId
        ? failureState.message
        : "";
  const checking = loading || (routeAvailable && project?.project_id !== projectId && !error);
  const [warning, setWarning] = useState("");

  useEffect(() => {
    let active = true;
    async function selectRouteProject() {
      if (loading) return;
      if (!routeAvailable) return;
      if (project?.project_id !== projectId) await selectProject(projectId);
      if (active) setFailureState(null);
    }
    void selectRouteProject();
    return () => {
      active = false;
    };
  }, [projectId, project?.project_id, routeAvailable, loading, selectProject]);

  useEffect(() => {
    if (checking || project?.project_id !== projectId || failure) return;
    let active = true;
    async function verifyAccess() {
      try {
        await getProject(projectId);
        if (active) setWarning("");
      } catch (cause) {
        if (!active || !(cause instanceof ApiError)) return;
        if (cause.status === 403 || cause.status === 404) {
          setFailureState({
            projectId,
            message:
              cause.status === 403
                ? "You no longer have access to this project."
                : "This project no longer exists.",
          });
        } else setWarning("Project access could not be refreshed. Existing project data remains visible.");
      }
    }
    void verifyAccess();
    const timer = window.setInterval(() => void verifyAccess(), 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [checking, project?.project_id, projectId, failure]);

  if (checking || transitioning) {
    return (
      <div className="grid min-w-0 min-h-screen content-center justify-items-center gap-[18px] p-6 text-center">
        <p role="status">Verifying project access…</p>
      </div>
    );
  }
  if (failure)
    return (
      <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10">
        <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5">
          <h1>Project unavailable</h1>
          <p role="alert">{failure}</p>
          <button
            className={buttonClassName("secondary")}
            onClick={() => router.replace("/dashboard/projects")}
          >
            Back to projects
          </button>
        </section>
      </div>
    );
  if (project?.project_id !== projectId) {
    return (
      <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10">
        <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5">
          <h1>Project selection failed</h1>
          <p role="alert">{error || "Could not switch to this project."}</p>
          <button
            className={buttonClassName("secondary")}
            onClick={() => router.replace("/dashboard/projects")}
          >
            Back to projects
          </button>
        </section>
      </div>
    );
  }
  return (
    <>
      {warning && (
        <p className={alertClassName("neutral")} role="status">
          {warning}
        </p>
      )}
      {children}
    </>
  );
}
