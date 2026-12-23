import { buttonClassName } from "@/components/ui/button";
import Link from "next/link";

export default function ProjectNotFound() {
  return (
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10">
      <section className="min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none p-5">
        <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
          404 / PROJECT
        </div>
        <h1>Page not found</h1>
        <p>The requested repository, resource, run or deployment route is invalid.</p>
        <Link className={buttonClassName("secondary")} href="/dashboard/projects">
          Back to projects
        </Link>
      </section>
    </div>
  );
}
