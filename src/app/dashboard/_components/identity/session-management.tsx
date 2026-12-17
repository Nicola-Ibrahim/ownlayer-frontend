import type { BrowserSession } from "@/lib/api/identity";

function formatSessionDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "unknown"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function SessionManagement({
  sessions,
  cursor,
  loading,
  busy,
  disabled,
  currentSessionId,
  onRefresh,
  onLoadMore,
  onRevoke,
  onRevokeAll,
}: {
  sessions: BrowserSession[];
  cursor: string | null;
  loading: boolean;
  busy: boolean;
  disabled: boolean;
  currentSessionId: string;
  onRefresh: () => void;
  onLoadMore: () => void;
  onRevoke: (session: BrowserSession) => void;
  onRevokeAll: () => void;
}) {
  return (
    <>
      <div className="identity-subheading">
        <div>
          <h3>Active sessions</h3>
          <p>Review devices that can access your account.</p>
        </div>
        <button className="secondary-button" type="button" onClick={onRefresh} disabled={disabled}>
          Refresh
        </button>
      </div>
      {loading ? (
        <p className="identity-muted">Loading sessions…</p>
      ) : sessions.length === 0 ? (
        <p className="identity-muted">No active sessions were returned.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Session</th>
                <th>Last active</th>
                <th>Idle expiry</th>
                <th>Absolute expiry</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((session) => {
                const current = session.current || session.session_id === currentSessionId;
                return (
                  <tr key={session.session_id}>
                    <td>{current ? "This browser" : <span className="mono">{session.session_id}</span>}</td>
                    <td>{formatSessionDate(session.last_seen_at)}</td>
                    <td>{formatSessionDate(session.idle_expires_at)}</td>
                    <td>{formatSessionDate(session.absolute_expires_at)}</td>
                    <td>
                      <button
                        className="identity-danger-button"
                        type="button"
                        onClick={() => onRevoke(session)}
                        disabled={disabled}
                      >
                        {current ? "End session" : "Revoke"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {cursor && (
        <button className="secondary-button" type="button" onClick={onLoadMore}>
          Load more sessions
        </button>
      )}
      <button
        className="identity-danger-button identity-revoke-all"
        type="button"
        onClick={onRevokeAll}
        disabled={disabled || sessions.length === 0}
      >
        {busy ? "Working…" : "Sign out all sessions"}
      </button>
    </>
  );
}
