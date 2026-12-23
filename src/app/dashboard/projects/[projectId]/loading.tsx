export default function ProjectLoading() {
  return (
    <div className="mx-auto w-full max-w-[1450px] min-w-0 px-8 pt-8 pb-16 max-[1050px]:px-6 max-[1050px]:pt-7 max-[1050px]:pb-[52px] max-[740px]:px-4 max-[740px]:pt-4 max-[740px]:pb-10">
      <p
        className="min-h-[100px] rounded-[var(--radius-md)] bg-[color-mix(in_srgb,var(--color-border)_75%,var(--color-surface))]"
        role="status"
        aria-label="Loading project"
      />
    </div>
  );
}
