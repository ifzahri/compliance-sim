import { useState } from 'react';
import { Bell } from 'lucide-react';
import { useIam, usePolicy } from '../gateway/hooks';

/** The changes made in this sandbox, newest first. */
export function Notifications() {
  const { data: iam } = useIam();
  const { data: policy } = usePolicy();
  const events = [...(iam?.log ?? []), ...(policy?.log ?? [])].sort((a, b) =>
    b.at.localeCompare(a.at),
  );
  const [seen, setSeen] = useState<number>();
  // What already happened before this visit is not news.
  if (seen === undefined && iam && policy) setSeen(events.length);
  const unread = Math.max(0, events.length - (seen ?? events.length));
  return (
    <>
      <button
        className="btn relative w-8 px-0 max-md:w-11"
        aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
        popoverTarget="notifications"
        onClick={() => setSeen(events.length)}
      >
        <Bell className="size-4" aria-hidden />
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-4 rounded-full bg-brand px-1 text-[0.6875rem] leading-4 font-semibold text-white tabular-nums">
            {unread}
          </span>
        )}
      </button>
      <div
        id="notifications"
        popover="auto"
        className="fixed top-14 right-2 left-auto m-0 max-h-[70dvh] w-88 max-w-[calc(100vw-1rem)] overflow-auto rounded-lg p-4 text-ink shadow-overlay"
      >
        <h2 className="mb-3 text-base leading-5">Notifications</h2>
        {events.length === 0 ? (
          <p className="text-muted">No changes yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {events.slice(0, 20).map((e, i) => (
              <li key={i} className="py-2">
                {e.text}
                <span className="block text-xs text-subtlest tabular-nums">
                  {new Date(e.at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
