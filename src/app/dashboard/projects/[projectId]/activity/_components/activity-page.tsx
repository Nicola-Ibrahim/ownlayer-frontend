export function ActivityPage() {
  return (
    <div className="content-wrap">
      <header className="page-heading">
        <div>
          <div className="eyebrow">PROJECT WORKSPACE</div>
          <h1>Activity</h1>
          <p>Project activity will appear here when the backend exposes an authorized activity endpoint.</p>
        </div>
      </header>
      <section className="panel" role="status">
        <h2>Activity feed unavailable</h2>
        <p className="identity-muted">
          The current backend does not provide a project activity route. No placeholder events are shown.
        </p>
      </section>
    </div>
  );
}
