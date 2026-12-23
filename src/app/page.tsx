import { buttonClassName } from "@/components/ui/button";
import Link from "next/link";
import { ThemeToggle } from "@/components/ui/theme-toggle";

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
    <main className="min-h-screen w-full bg-ownlayer-background text-ownlayer-text">
      <header className="flex min-h-[84px] items-center gap-6 border-b border-ownlayer-border bg-ownlayer-surface-subtle px-10 py-4 max-[1100px]:flex-wrap max-[1100px]:justify-between max-[1100px]:px-6 max-[640px]:min-h-16 max-[640px]:gap-3 max-[640px]:bg-ownlayer-surface max-[640px]:px-4 max-[640px]:py-2.5">
        <Link
          href="/"
          className="flex-[0_0_220px] text-[28px] font-bold tracking-[-0.045em] text-ownlayer-brand max-[1100px]:basis-auto max-[640px]:text-[19px]"
          aria-label="Ownlayer home"
        >
          ownlayer
        </Link>
        <nav
          className="flex flex-1 items-center gap-6 text-[13px] text-ownlayer-muted transition-colors [&_a:hover]:text-ownlayer-text max-[1100px]:order-3 max-[1100px]:basis-full max-[1100px]:py-1 max-[640px]:hidden"
          aria-label="Main navigation"
        >
          <a href="#product">Product</a>
          <a href="#how-it-works">How it works</a>
          <a href="#architecture">Documentation</a>
        </nav>
        <div className="flex items-center gap-6 max-[640px]:ml-auto">
          <div className="flex items-center gap-4 max-[640px]:hidden">
            <Link className={buttonClassName("secondary", "min-h-9 min-w-[148px] text-xs")} href={demoHref}>
              Explore demo
            </Link>
            <Link
              className={buttonClassName(
                "primary",
                "min-h-11 min-w-[200px] rounded-lg border-ownlayer-brand bg-ownlayer-brand px-5 text-[13px] font-semibold text-ownlayer-brand-on hover:border-ownlayer-brand-hover hover:bg-ownlayer-brand-hover",
              )}
              href="mailto:beta@ownlayer.com?subject=Ownlayer%20beta%20access"
            >
              Request beta access
            </Link>
          </div>
          <div className="hidden items-center gap-2.5 max-[640px]:flex [&_.theme-toggle]:h-11 [&_.theme-toggle]:min-h-11 [&_.theme-toggle]:w-16 [&_.theme-toggle]:min-w-16 [&_.theme-toggle]:rounded-lg [&_.theme-toggle]:border [&_.theme-toggle]:border-ownlayer-border [&_.theme-toggle]:bg-ownlayer-surface [&_.theme-toggle]:px-2.5 [&_.theme-toggle]:text-[13px] [&_.theme-toggle]:text-ownlayer-text [&_.theme-toggle-desktop]:hidden [&_.theme-toggle-mobile]:inline">
            <ThemeToggle labelled compact />
            <Link
              className="inline-flex min-h-11 min-w-[78px] items-center justify-center rounded-lg border border-ownlayer-border bg-ownlayer-surface px-2.5 text-[13px] text-ownlayer-text"
              href="/login"
            >
              Sign in
            </Link>
          </div>
        </div>
      </header>

      <section
        className="grid min-w-0 min-h-[576px] grid-cols-[minmax(0,590px)_minmax(0,674px)] items-start justify-between gap-12 px-[max(40px,calc((100vw-1312px)/2))] py-16 max-[1100px]:grid-cols-1 max-[1100px]:px-8 max-[1100px]:py-14 max-[640px]:min-h-0 max-[640px]:gap-[22px] max-[640px]:px-4 max-[640px]:pb-0 max-[640px]:pt-4"
        id="product"
        aria-labelledby="hero-title"
      >
        <div className="max-w-[590px] max-[1100px]:max-w-[760px]">
          <p className="mb-6 font-mono text-[11px] font-semibold tracking-[0.025em] text-ownlayer-brand max-[640px]:mb-[22px] max-[640px]:inline-flex max-[640px]:rounded-md max-[640px]:bg-ownlayer-brand/10 max-[640px]:px-3 max-[640px]:py-[7px] max-[640px]:text-xs max-[640px]:font-medium max-[640px]:leading-4 max-[640px]:tracking-normal max-[640px]:normal-case">
            <span className="max-[640px]:hidden">PRIVATE BETA&nbsp; / &nbsp;BRING YOUR OWN SERVER</span>
            <span className="hidden max-[640px]:inline">Private beta</span>
          </p>
          <h1
            className="m-0 grid min-w-0 text-[clamp(42px,4.1667vw,60px)] font-semibold tracking-[-0.012em] leading-[1.3] max-[640px]:text-[34px] max-[640px]:tracking-[-0.035em] max-[640px]:leading-[1.35]"
            id="hero-title"
          >
            <span>Your code.</span>
            <span>Your infrastructure.</span>
            <span>Your control.</span>
          </h1>
          <p className="mb-7 mt-6 max-w-[550px] text-lg leading-[1.25] text-ownlayer-muted max-[640px]:my-[22px] max-[640px]:text-[15px] max-[640px]:leading-[1.35]">
            Go from source code to a running application on servers you own. Review the architecture, generate
            portable configuration and deliver with GitHub Actions.
          </p>
          <div className="flex flex-wrap items-center gap-3 max-[640px]:grid max-[640px]:grid-cols-1 max-[640px]:gap-2.5">
            <Link
              className={buttonClassName(
                "primary",
                "min-h-11 w-[206px] rounded-lg border-ownlayer-brand bg-ownlayer-brand px-5 text-[13px] font-semibold text-ownlayer-brand-on hover:border-ownlayer-brand-hover hover:bg-ownlayer-brand-hover max-[640px]:w-full max-[640px]:text-sm",
              )}
              href="mailto:beta@ownlayer.com?subject=Ownlayer%20beta%20access"
            >
              Request beta access
            </Link>
            <Link
              className={buttonClassName(
                "secondary",
                "min-h-9 min-w-[148px] text-xs max-[640px]:min-h-11 max-[640px]:w-full max-[640px]:text-sm",
              )}
              href={demoHref}
            >
              Explore demo
            </Link>
          </div>
        </div>

        <section
          className="w-full max-w-[760px] rounded-lg border border-ownlayer-border bg-ownlayer-surface p-6 max-[640px]:p-4"
          id="architecture"
          aria-labelledby="architecture-title"
        >
          <p className="mb-[14px] font-mono text-[11px] font-semibold text-ownlayer-brand max-[640px]:hidden">
            DEPLOYMENT PLAN / 01
          </p>
          <h2
            className="mb-4 text-2xl font-semibold max-[640px]:mb-[14px] max-[640px]:text-base"
            id="architecture-title"
          >
            Source to production
          </h2>
          <div
            className="flex min-h-[58px] items-center justify-between gap-2 rounded-lg border border-ownlayer-border bg-ownlayer-surface-raised p-3 text-sm max-[640px]:min-h-[73px] max-[640px]:grid max-[640px]:grid-cols-1 max-[640px]:content-start max-[640px]:gap-[5px] max-[640px]:p-[15px] max-[640px]:text-xs"
            aria-label="GitHub to build and test to GHCR"
          >
            <strong className="hidden text-[13px] font-medium max-[640px]:block">Source</strong>
            <span className="max-[640px]:block">GitHub → Build &amp; test → GHCR</span>
          </div>
          <div className="mt-4 grid min-w-0 grid-cols-2 gap-4 max-[640px]:mt-[14px] max-[640px]:grid-cols-1 max-[640px]:gap-[14px]">
            <article className="flex min-h-44 flex-col items-start gap-3 rounded-lg border border-ownlayer-border bg-ownlayer-surface-subtle p-4 max-[640px]:grid max-[640px]:min-h-[73px] max-[640px]:content-start max-[640px]:gap-[5px] max-[640px]:p-[15px]">
              <h3 className="m-0 text-base font-semibold max-[640px]:text-sm max-[640px]:leading-5">
                Development VPS
              </h3>
              <p className="m-0 text-xs text-ownlayer-muted max-[640px]:hidden">HTTPS / reverse proxy</p>
              <p className="m-0 text-xs text-ownlayer-muted max-[640px]:hidden">FastAPI → PostgreSQL</p>
              <p className="m-0 hidden text-xs leading-[18px] text-ownlayer-muted max-[640px]:block">
                HTTPS / FastAPI / PostgreSQL
              </p>
              <span className="mt-auto text-[11px] text-ownlayer-brand max-[640px]:hidden">
                Development deploy via GitHub Actions
              </span>
            </article>
            <article className="flex min-h-44 flex-col items-start gap-3 rounded-lg border border-ownlayer-border bg-ownlayer-surface-subtle p-4 max-[640px]:grid max-[640px]:min-h-[73px] max-[640px]:content-start max-[640px]:gap-[5px] max-[640px]:p-[15px]">
              <h3 className="m-0 text-base font-semibold max-[640px]:text-sm max-[640px]:leading-5">
                Production VPS
              </h3>
              <p className="m-0 text-xs text-ownlayer-muted max-[640px]:hidden">HTTPS / reverse proxy</p>
              <p className="m-0 text-xs text-ownlayer-muted max-[640px]:hidden">FastAPI → PostgreSQL</p>
              <span className="mt-auto text-[11px] text-ownlayer-brand max-[640px]:mt-0 max-[640px]:text-ownlayer-muted">
                Approved artifact promotion
              </span>
            </article>
          </div>
          <p className="mb-0 mt-[14px] text-[11px] leading-[1.5] text-ownlayer-muted max-[640px]:text-xs max-[640px]:leading-[18px]">
            Customer-owned repository, registry and infrastructure.
          </p>
        </section>
      </section>

      <section
        className="bg-ownlayer-surface-subtle px-[max(48px,calc((100vw-1344px)/2))] py-12 max-[1100px]:px-8 max-[640px]:px-4 max-[640px]:pb-4 max-[640px]:pt-[22px]"
        id="how-it-works"
        aria-labelledby="workflow-title"
      >
        <div>
          <h2
            className="m-0 text-[27px] font-semibold max-[640px]:text-[26px] max-[640px]:leading-[1.35]"
            id="workflow-title"
          >
            Launch a system, not just a container.
          </h2>
        </div>
        <div className="mt-6 grid min-w-0 grid-cols-3 gap-4 max-[1100px]:grid-cols-2 max-[640px]:mt-[22px] max-[640px]:grid-cols-1 max-[640px]:gap-[22px]">
          {stages.map((stage) => (
            <article
              className="min-h-[140px] rounded-lg border border-ownlayer-border bg-ownlayer-surface p-6 max-[640px]:min-h-[103px] max-[640px]:p-4"
              key={stage.number}
            >
              <h3 className="mb-3 text-base font-semibold max-[640px]:mb-2 max-[640px]:text-sm">
                <span className="font-mono text-xs text-ownlayer-brand">{stage.number}</span> / {stage.title}
              </h3>
              <p className="m-0 text-[13px] leading-[1.55] text-ownlayer-muted max-[640px]:leading-[18px]">
                {stage.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      <footer className="flex min-h-[106px] items-center justify-between gap-5 border-t border-ownlayer-border px-10 py-8 text-xs text-ownlayer-muted max-[640px]:min-h-[50px] max-[640px]:px-4 max-[640px]:py-4 max-[640px]:text-[11px]">
        <span>ownlayer&nbsp; / &nbsp;Customer-owned deployment automation</span>
        <span className="ml-auto max-[640px]:hidden">Concept · Private beta</span>
      </footer>
    </main>
  );
}
