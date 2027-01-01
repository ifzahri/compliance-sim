import type { Segment } from './interfaces';

/** A share of a whole. The track is a lighter step of the fill. */
export const Meter = ({ value, label }: { value: number; label: string }) => (
  <div
    role="meter"
    aria-label={label}
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(value * 100)}
    className="h-2 overflow-hidden rounded-full bg-info-soft"
  >
    <div className="h-full rounded-full bg-brand" style={{ width: `${value * 100}%` }} />
  </div>
);

/** Parts of a bar, separated by a gap. `of` sets the value that fills the whole width. */
export const StackedBar = ({
  segments,
  of,
  label,
}: {
  segments: Segment[];
  of: number;
  label: string;
}) => (
  <div
    role="img"
    aria-label={`${label}: ${segments.map((s) => `${s.value} ${s.label.toLowerCase()}`).join(', ')}`}
    className="flex h-4 gap-0.5"
  >
    {segments
      .filter((s) => s.value > 0)
      .map((s) => (
        <div
          key={s.label}
          title={`${label}: ${s.value} ${s.label.toLowerCase()}`}
          className="rounded-xs transition-[filter] duration-150 hover:brightness-90"
          style={{ width: `${(s.value / of) * 100}%`, background: s.color }}
        />
      ))}
  </div>
);

export const Legend = ({ segments }: { segments: Omit<Segment, 'value'>[] }) => (
  <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
    {segments.map((s) => (
      <li key={s.label} className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-xs" style={{ background: s.color }} />
        {s.label}
      </li>
    ))}
  </ul>
);
