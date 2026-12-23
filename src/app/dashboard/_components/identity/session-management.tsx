import { buttonClassName } from "@/components/ui/button";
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
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="mb-1.5 text-[15px]">Active sessions</h3>
          <p className="m-0 text-[11px] text-ownlayer-muted">Review devices that can access your account.</p>
        </div>
        <button
          className={buttonClassName("secondary")}
          type="button"
          onClick={onRefresh}
          disabled={disabled}
        >
          Refresh
        </button>
      </div>
      {loading ? (
        <p className="text-[11px] text-ownlayer-muted">Loading sessions…</p>
      ) : sessions.length === 0 ? (
        <p className="text-[11px] text-ownlayer-muted">No active sessions were returned.</p>
      ) : (
        <div className="w-full max-w-full overflow-x-auto overscroll-x-contain">
          <table className="w-full border-collapse text-left whitespace-nowrap [&_th]:border-b [&_th]:border-ownlayer-border [&_th]:bg-ownlayer-surface [&_th]:px-[13px] [&_th]:py-[11px] [&_th]:text-[11px] [&_th]:font-[550] [&_th]:text-ownlayer-muted [&_td]:border-b [&_td]:border-ownlayer-border [&_td]:px-[13px] [&_td]:py-[11px] [&_td]:text-xs [&_tbody_tr:hover_td]:bg-ownlayer-surface-hover/65">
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
                        className="rounded border border-ownlayer-danger/35 bg-ownlayer-danger/10 px-2.5 py-2 text-[10px] text-ownlayer-danger hover:bg-ownlayer-danger/15"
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
        <button className={buttonClassName("secondary")} type="button" onClick={onLoadMore}>
          Load more sessions
        </button>
      )}
      <button
        className="mt-[14px] w-fit rounded border border-ownlayer-danger/35 bg-ownlayer-danger/10 px-2.5 py-2 text-[10px] text-ownlayer-danger hover:bg-ownlayer-danger/15"
        type="button"
        onClick={onRevokeAll}
        disabled={disabled || sessions.length === 0}
      >
        {busy ? "Working…" : "Sign out all sessions"}
      </button>
    </>
  );
}
