export function ActivityPage() {
  return (
    <div className="content-wrap">
      <header className="page-heading">
        <div>
          <div className="eyebrow">PROJECT / ACTIVITY</div>
          <h1>Activity</h1>
          <p>Review project activity in one place.</p>
        </div>
      </header>
      <section className="panel" role="status">
        <h2>Project activity is unavailable</h2>
        <p className="identity-muted">No activity entries are available for this project.</p>
      </section>
    </div>
  );
}
