"use client";

export default function ProjectError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="content-wrap">
      <section className="panel">
        <h1>Project workspace unavailable</h1>
        <p role="alert">{error.message || "The project page encountered an error."}</p>
        <button className="secondary-button" onClick={reset}>
          Try again
        </button>
      </section>
    </div>
  );
}
