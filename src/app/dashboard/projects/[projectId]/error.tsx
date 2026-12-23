"use client";

import { buttonClassName } from "@/components/ui/button";
export default function ProjectError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10">
      <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5">
        <h1>Project unavailable</h1>
        <p role="alert">{error.message || "The project page encountered an error."}</p>
        <button className={buttonClassName("secondary")} onClick={reset}>
          Try again
        </button>
      </section>
    </div>
  );
}
