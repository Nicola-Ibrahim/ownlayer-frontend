import type { ReactNode } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export function AccountEntryLayout({
  breadcrumb,
  contextLabel,
  contextTitle,
  contextDescription,
  contextNote,
  showThemeToggle = false,
  sectionLabelledBy,
  children,
}: {
  breadcrumb: string;
  contextLabel: string;
  contextTitle: string;
  contextDescription: string;
  contextNote: string;
  showThemeToggle?: boolean;
  sectionLabelledBy?: string;
  children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-ownlayer-background">
      <header className="flex min-h-[76px] items-center gap-6 border-b border-ownlayer-border bg-ownlayer-surface-subtle px-6 py-4 max-[520px]:gap-[14px] max-[520px]:px-4">
        <Link
          className="text-xl font-bold tracking-[-0.035em] text-ownlayer-brand"
          href="/"
          aria-label="Ownlayer home"
        >
          ownlayer
        </Link>
        <span className="flex-1 text-[13px] text-ownlayer-muted">{breadcrumb}</span>
        {showThemeToggle && <ThemeToggle />}
      </header>
      <div className="mx-auto mt-28 grid min-w-0 w-[min(1080px,calc(100%-48px))] grid-cols-[minmax(0,720px)_minmax(240px,336px)] items-start gap-6 pb-20 max-[800px]:mt-12 max-[800px]:grid-cols-1 max-[520px]:mt-8 max-[520px]:w-[calc(100%-32px)]">
        <section
          className="rounded-lg border border-ownlayer-border bg-ownlayer-surface p-7 max-[520px]:p-5"
          aria-labelledby={sectionLabelledBy}
        >
          {children}
        </section>
        <aside className="rounded-lg border border-ownlayer-border bg-ownlayer-surface-subtle p-6 max-[520px]:p-5">
          <p className="mb-[18px] font-mono text-[11px] font-semibold text-ownlayer-brand">{contextLabel}</p>
          <h2 className="mb-3 text-lg font-semibold">{contextTitle}</h2>
          <p className="m-0 text-[13px] leading-[1.55] text-ownlayer-muted">{contextDescription}</p>
          <p className="mt-4 text-xs text-ownlayer-muted">{contextNote}</p>
        </aside>
      </div>
    </main>
  );
}
