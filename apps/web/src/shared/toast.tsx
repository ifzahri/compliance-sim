import { useSyncExternalStore } from 'react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import type { Toast } from './interfaces';

let toasts: Toast[] = [];
let next = 0;
const listeners = new Set<() => void>();
const set = (list: Toast[]) => {
  toasts = list;
  listeners.forEach((listener) => listener());
};
const dismiss = (id: number) => set(toasts.filter((t) => t.id !== id));

/** Says what just happened, wherever on the page the visitor is. Errors stay until dismissed. */
export function notify(text: string, { bad = false } = {}) {
  const id = ++next;
  set([...toasts.slice(-2), { id, text, bad }]);
  if (!bad) setTimeout(() => dismiss(id), 6000);
}

export function Toaster() {
  const list = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => toasts,
  );
  return (
    <div
      role="status"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-2"
    >
      {list.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex gap-3 rounded-lg bg-white px-4 py-3 shadow-overlay"
        >
          {t.bad ? (
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-bad-icon" aria-label="Error" />
          ) : (
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-good-icon" aria-hidden />
          )}
          <span className="min-w-0 flex-1 break-words">{t.text}</span>
          <button
            className="icon-button -my-1 -mr-2"
            aria-label="Dismiss"
            onClick={() => dismiss(t.id)}
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}
