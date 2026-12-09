import "./public-presentation.module.css";
import Link from "next/link";
import { ThemeToggle } from "@/components/ui/theme-toggle";

const features = [
  {
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 19V5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1 0-4h13M8 7h7" />
      </svg>
    ),
    title: "Repositories",
    description: "Manage connected GitHub repositories and project access.",
  },
  {
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="3" width="6" height="6" rx="1" />
        <rect x="15" y="15" width="6" height="6" rx="1" />
        <path d="M6 9v9h9M15 6h6m-3-3v6" />
      </svg>
    ),
    title: "Delivery",
    description: "Inspect workflows, runs, logs and deployment history.",
  },
  {
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <ellipse cx="12" cy="5" rx="8" ry="3" />
        <path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0" />
      </svg>
    ),
    title: "Infrastructure",
    description: "Request approved temporary databases and track operations.",
  },
];

export default function Home() {
  return (
    <main className="public-landing">
      <nav className="public-nav" aria-label="Main navigation">
        <Link href="/" className="brand">
          <span className="brand-mark">DH</span>
          <span>Developers Hub</span>
        </Link>
        <div className="public-actions">
          <ThemeToggle />
          <Link className="secondary-button" href="/preview">
            Explore demo
          </Link>
          <Link className="primary-button" href="/login">
            Sign in
          </Link>
        </div>
      </nav>
      <section className="public-hero">
        <h1>One workspace for your engineering projects.</h1>
        <p>
          Connect repositories, monitor delivery and provision temporary infrastructure—with project scoped
          access.
        </p>
        <div className="public-actions">
          <Link className="primary-button" href="/dashboard/projects">
            Open workspace
          </Link>
          <Link className="secondary-button" href="/preview">
            Explore full preview →
          </Link>
        </div>
      </section>
      <section className="public-feature-grid" aria-label="Platform capabilities">
        {features.map((feature) => (
          <article className="panel public-feature" key={feature.title}>
            <span className="public-feature-icon">{feature.icon}</span>
            <h2>{feature.title}</h2>
            <p>{feature.description}</p>
          </article>
        ))}
      </section>
      <footer className="public-footer">
        <span>
          Developers Hub <span>/</span> Internal developer platform
        </span>
        <span>Need an account? Contact your platform administrator.</span>
      </footer>
    </main>
  );
}
