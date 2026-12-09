import { ProjectAccess } from "./_components/project-access";

export default function ProjectLayout({ children }: { children: React.ReactNode }) {
  return <ProjectAccess>{children}</ProjectAccess>;
}
