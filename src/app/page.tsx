import Link from "next/link";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import styles from "./public-presentation.module.css";

const stages = [
  {
    number: "01",
    title: "Connect",
    description: "Import an existing repository or publish your local project to GitHub.",
  },
  {
    number: "02",
    title: "Configure",
    description: "Connect your VPS and review the proposed architecture and files.",
  },
  {
    number: "03",
    title: "Deploy",
    description: "Build once, promote releases and keep your infrastructure portable.",
  },
];
const demoHref =
  process.env.NODE_ENV === "development" ? "/dashboard/projects/sample-project?sample=1" : "/login";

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
          <div className={styles.desktopActions}>
            <Link className={`secondary-button ${styles.demoButton}`} href={demoHref}>
              Explore demo
            </Link>
            <Link
              className={`primary-button ${styles.cta}`}
              href="mailto:beta@ownlayer.com?subject=Ownlayer%20beta%20access"
            >
              Request beta access
            </Link>
          </div>
          <div className={styles.mobileActions}>
            <ThemeToggle labelled compact />
            <Link className={styles.signIn} href="/login">
              Sign in
            </Link>
          </div>
        </div>
      </header>

      <section className={styles.hero} id="product" aria-labelledby="hero-title">
        <div className={styles.positioning}>
          <p className={styles.eyebrow}>
            <span className={styles.desktopEyebrow}>PRIVATE BETA&nbsp; / &nbsp;BRING YOUR OWN SERVER</span>
            <span className={styles.mobileEyebrow}>Private beta</span>
          </p>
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
            <Link className={`secondary-button ${styles.demoButton}`} href={demoHref}>
              Explore demo
            </Link>
          </div>
        </div>

        <section className={styles.architecture} id="architecture" aria-labelledby="architecture-title">
          <p className={styles.architectureLabel}>DEPLOYMENT PLAN / 01</p>
          <h2 id="architecture-title">Source to production</h2>
          <div className={styles.sourceFlow} aria-label="GitHub to build and test to GHCR">
            <strong className={styles.sourceLabel}>Source</strong>
            <span className={styles.flowPath}>GitHub → Build &amp; test → GHCR</span>
          </div>
          <div className={styles.environments}>
            <article className={`${styles.environment} ${styles.environmentDevelopment}`}>
              <h3>Development VPS</h3>
              <p>HTTPS / reverse proxy</p>
              <p>FastAPI → PostgreSQL</p>
              <p className={styles.environmentMobileSummary}>HTTPS / FastAPI / PostgreSQL</p>
              <span>Development deploy via GitHub Actions</span>
            </article>
            <article className={`${styles.environment} ${styles.environmentProduction}`}>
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
        <span className={styles.footerConcept}>Concept · Private beta</span>
      </footer>
    </main>
  );
}
