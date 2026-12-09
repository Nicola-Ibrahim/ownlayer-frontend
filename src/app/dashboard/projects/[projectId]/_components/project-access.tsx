"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ApiError, api } from "@/lib/api/client";
import { useWorkspace } from "@/features/workspace/session";

export function ProjectAccess({ children }: { children: React.ReactNode }) {
  const { projectId } = useParams<{ projectId: string }>();
  const { project, projects, loading, transitioning, error, selectProject } = useWorkspace();
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [failure, setFailure] = useState("");
  const [warning, setWarning] = useState("");

  useEffect(() => {
    let active = true;
    setChecking(true);
    setFailure("");
    async function selectRouteProject() {
      if (loading) return;
      if (!projects.some((item) => item.project_id === projectId)) {
        setFailure("This project is not available to your account.");
        setChecking(false);
        return;
      }
      if (project?.project_id !== projectId) await selectProject(projectId);
      if (active) setChecking(false);
    }
    void selectRouteProject();
    return () => { active = false; };
  }, [projectId, project?.project_id, projects, loading, selectProject]);

  useEffect(() => {
    if (checking || project?.project_id !== projectId || failure) return;
    let active = true;
    async function verifyAccess() {
      try {
        await api(`projects/${projectId}`);
        if (active) setWarning("");
      } catch (cause) {
        if (!active || !(cause instanceof ApiError)) return;
        if (cause.status === 403 || cause.status === 404) {
          setFailure(cause.status === 403 ? "You no longer have access to this project." : "This project no longer exists.");
        } else setWarning("Project access could not be refreshed. Existing project data remains visible.");
      }
    }
    void verifyAccess();
    const timer = window.setInterval(() => void verifyAccess(), 30_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [checking, project?.project_id, projectId, failure]);

  if (checking || transitioning) {
    return <div className="center-screen"><p role="status">Verifying project access…</p></div>;
  }
  if (failure) return <div className="content-wrap"><section className="panel"><h1>Project unavailable</h1><p role="alert">{failure}</p><button className="secondary-button" onClick={() => router.replace("/dashboard/projects")}>Back to projects</button></section></div>;
  if (project?.project_id !== projectId) {
    return <div className="content-wrap"><section className="panel"><h1>Project selection failed</h1><p role="alert">{error || "The workspace session could not be changed to this project."}</p><button className="secondary-button" onClick={() => router.replace("/dashboard/projects")}>Back to projects</button></section></div>;
  }
  return <>{warning && <p className="alert" role="status">{warning}</p>}{children}</>;
}
