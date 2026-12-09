import Link from "next/link";

export default function ProjectNotFound() {
  return (
    <div className="content-wrap">
      <section className="panel">
        <div className="eyebrow">404 / PROJECT WORKSPACE</div>
        <h1>Page not found</h1>
        <p>The requested repository, resource, run or deployment route is invalid.</p>
        <Link className="secondary-button" href="/dashboard/projects">
          Back to projects
        </Link>
      </section>
    </div>
  );
}
