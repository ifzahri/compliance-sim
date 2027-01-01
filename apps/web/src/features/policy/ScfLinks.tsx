import { useState } from 'react';
import type { ControlLink } from '@sandbox/controls';

export function ScfLinks({ links }: { links: ControlLink[] }) {
  const [all, setAll] = useState(false);
  const [why, setWhy] = useState<ControlLink>();
  if (links.length === 0) return <span className="text-muted">None</span>;
  const chip =
    'inline-flex min-h-6 items-center rounded border px-1.5 text-xs text-muted hover:bg-neutral max-md:min-h-11 max-md:min-w-11 max-md:justify-center';
  return (
    <span className="block">
      <span className="flex flex-wrap items-center gap-1">
        {(all ? links : links.slice(0, 4)).map((l) => (
          <button
            key={l.scfId}
            className={`${chip} ${why === l ? 'border-brand bg-selected' : 'border-line bg-white'}`}
            aria-expanded={why === l}
            onClick={() => setWhy(why === l ? undefined : l)}
          >
            {l.scfId}
          </button>
        ))}
        {links.length > 4 && (
          <button className="btn-link min-h-6 px-1" onClick={() => setAll(!all)}>
            {all ? 'Fewer' : `+${links.length - 4}`}
          </button>
        )}
      </span>
      {why && (
        <span className="mt-1 block text-xs text-muted" role="status">
          {why.scfId} is a candidate to review. Shared controls: {why.via.join(', ')}
        </span>
      )}
    </span>
  );
}
