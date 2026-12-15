import Link from "next/link";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import styles from "./public-presentation.module.css";

const stages = [
  {
    number: "01",
    title: "Connect",
    description: "Authorize GitHub and choose the repositories that belong to your project.",
  },
  {
    number: "02",
    title: "Configure",
    description: "Review your services, environments and proposed hosting configuration.",
  },
  {
    number: "03",
    title: "Deploy",
    description: "Build once, promote releases and keep your infrastructure portable as you operate.",
  },
];

export default function Home() {
  return (
    <main className={styles.landing}>
      <header className={styles.header}>
        <Link href="/" className={styles.wordmark} aria-label="Ownlayer home">
          ownlayer
        </Link>
        <nav className={styles.navigation} aria-label="Main navigation">
          <a href="#product">Product</a>
          <a href="#how-it-works">How it works</a>
          <a href="#architecture">Documentation</a>
        </nav>
        <div className={styles.headerActions}>
          <Link className={`secondary-button ${styles.demoButton}`} href="/preview">
            Explore demo
          </Link>
          <Link
            className={`primary-button ${styles.cta}`}
            href="mailto:beta@ownlayer.com?subject=Ownlayer%20beta%20access"
          >
            Request beta access
          </Link>
        </div>
      </header>

      <section className={styles.hero} id="product" aria-labelledby="hero-title">
        <div className={styles.positioning}>
          <p className={styles.eyebrow}>PRIVATE BETA&nbsp; / &nbsp;BRING YOUR OWN SERVER</p>
          <h1 id="hero-title">
            <span>Your code.</span>
            <span>Your infrastructure.</span>
            <span>Your control.</span>
          </h1>
          <p className={styles.intro}>
            Go from source code to a running application on servers you own. Review the architecture, generate
            portable configuration and deliver with GitHub Actions.
          </p>
          <div className={styles.heroActions}>
            <Link
              className={`primary-button ${styles.cta}`}
              href="mailto:beta@ownlayer.com?subject=Ownlayer%20beta%20access"
            >
              Request beta access
            </Link>
            <Link className={`secondary-button ${styles.demoButton}`} href="/preview">
              Explore demo
            </Link>
          </div>
        </div>

        <section className={styles.architecture} id="architecture" aria-labelledby="architecture-title">
          <p className={styles.architectureLabel}>DEPLOYMENT PLAN / 01</p>
          <h2 id="architecture-title">Source to production</h2>
          <div className={styles.sourceFlow} aria-label="GitHub to build and test to GHCR">
            <span>GitHub</span>
            <span className={styles.flowArrow} aria-hidden="true">
              →
            </span>
            <span>Build &amp; test</span>
            <span className={styles.flowArrow} aria-hidden="true">
              →
            </span>
            <span>GHCR</span>
          </div>
          <div className={styles.environments}>
            <article className={styles.environment}>
              <h3>Development VPS</h3>
              <p>HTTPS / reverse proxy</p>
              <p>FastAPI → PostgreSQL</p>
              <span>Development deploy via GitHub Actions</span>
            </article>
            <article className={styles.environment}>
              <h3>Production VPS</h3>
              <p>HTTPS / reverse proxy</p>
              <p>FastAPI → PostgreSQL</p>
              <span>Approved artifact promotion</span>
            </article>
          </div>
          <p className={styles.architectureNote}>
            Customer-owned repository, registry and infrastructure. Exact hosting actions depend on project
            configuration.
          </p>
        </section>
      </section>

      <section className={styles.workflow} id="how-it-works" aria-labelledby="workflow-title">
        <div className={styles.sectionHeading}>
          <h2 id="workflow-title">Launch a system, not just a container.</h2>
        </div>
        <div className={styles.stageGrid}>
          {stages.map((stage) => (
            <article className={styles.stage} key={stage.number}>
              <h3>
                <span>{stage.number}</span> / {stage.title}
              </h3>
              <p>{stage.description}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className={styles.footer}>
        <span>ownlayer&nbsp; / &nbsp;Customer-owned deployment automation</span>
        <div className={styles.footerActions}>
          <Link href="/login">Sign in</Link>
          <ThemeToggle />
          <span>Concept · Private beta</span>
        </div>
      </footer>
    </main>
  );
}
