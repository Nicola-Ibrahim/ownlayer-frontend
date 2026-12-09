"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api/client";
import { useWorkspace } from "./session";
import { ResourcesPage } from "@/features/resources/page";
import { ActivityPage } from "@/features/activity/page";
import { ProjectArea } from "./project-area";
import { ProjectOverview } from "./project-overview";
import { ResourceDetail } from "@/features/resources/detail";
import { WorkflowRunDetail } from "./workflow-run-detail";
import { RepositoryDetail } from "./repository-detail";
import { ProjectSettings } from "./project-settings";

export function ProjectRoute({ section = [] }: { section?: string[] }) {
  const { projectId } = useParams<{ projectId: string }>(); const { project, projects, loading, transitioning, error, selectProject } = useWorkspace(); const router = useRouter();
  const [checking, setChecking] = useState(true); const [failure, setFailure] = useState("");
  useEffect(() => { let alive = true; async function verify() { if (loading) return; if (!projects.some((item) => item.project_id === projectId)) { setFailure("This project is not available to your account."); setChecking(false); return; } if (project?.project_id !== projectId) await selectProject(projectId); if (!alive) return; setChecking(false); } void verify(); return () => { alive = false; }; }, [projectId, project?.project_id, projects, loading, selectProject]);
  useEffect(() => { if (checking || project?.project_id !== projectId) return; let live = true; const check = () => void api(`projects/${projectId}`).catch((cause) => { if (!live || !(cause instanceof ApiError)) return; if (cause.status === 404) setFailure("This project no longer exists."); else if (cause.status === 403) setFailure("You no longer have access to this project."); }); check(); const timer = window.setInterval(check, 15000); return () => { live = false; window.clearInterval(timer); }; }, [checking, project?.project_id, projectId]);
  if (checking || transitioning) return <div className="center-screen"><p role="status">Verifying project access…</p></div>;
  if (failure) return <div className="content-wrap"><div className="panel"><h1>Project unavailable</h1><p role="alert">{failure}</p><button className="secondary-button" onClick={() => router.replace("/dashboard/projects")}>Back to projects</button></div></div>;
  if (project?.project_id !== projectId) return <div className="content-wrap"><section className="panel"><h1>Project selection failed</h1><p role="alert">{error || "The workspace session could not be changed to this project."}</p><div className="actions"><button className="secondary-button" onClick={() => router.replace("/dashboard/projects")}>Back to projects</button><button className="primary-button" onClick={() => { setChecking(true); setFailure(""); void selectProject(projectId).finally(() => setChecking(false)); }}>Retry</button></div></section></div>;
  if (section[0] === "resources" && section[1]) return <ResourceDetail id={section[1]} />;
  if (section[0] === "repositories" && section[1]) return <RepositoryDetail id={section[1]} />;
  if (section[0] === "resources") return <ResourcesPage />;
  if (section[0] === "activity") return <ActivityPage />;
  if (section[0] === "delivery" && section[1] && section[2] === "runs" && section[3]) return <WorkflowRunDetail repositoryId={section[1]} runId={section[3]} />;
  if (!section.length || section[0] === "overview") return <ProjectOverview />;
  if (section[0] === "settings") return <ProjectSettings />;
  if (["repositories", "integrations", "delivery"].includes(section[0])) return <ProjectArea section={section[0]} />;
  return <div className="content-wrap"><div className="panel"><h1>Page not found</h1><Link href={`/dashboard/projects/${projectId}`}>Return to project overview</Link></div></div>;
}
