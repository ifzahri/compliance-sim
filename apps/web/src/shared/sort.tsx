import { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import type { Sort } from './interfaces';

/** Click a column to sort by it, click again to reverse. Unsorted keeps the given order. */
export function useSort<T>(rows: T[], keys: Record<string, (row: T) => string>) {
  const [sort, setSort] = useState<Sort>();
  const toggle = (key: string) => setSort((s) => ({ key, down: s?.key === key ? !s.down : false }));
  const read = sort && keys[sort.key];
  const sorted = read
    ? [...rows].sort(
        (a, b) =>
          (sort.down ? -1 : 1) * read(a).localeCompare(read(b), undefined, { numeric: true }),
      )
    : rows;
  return { sorted, sort, toggle };
}

export const SortHeader = ({
  id,
  label,
  sort,
  toggle,
  className,
}: {
  id: string;
  label: string;
  sort: Sort | undefined;
  toggle: (key: string) => void;
  className?: string;
}) => {
  const active = sort?.key === id;
  const Icon = !active ? ChevronsUpDown : sort.down ? ArrowDown : ArrowUp;
  return (
    <th
      className={className}
      aria-sort={active ? (sort.down ? 'descending' : 'ascending') : 'none'}
    >
      <button
        className={`-mx-1 inline-flex items-center gap-1 rounded px-1 font-semibold hover:bg-neutral ${active ? 'text-ink' : ''}`}
        onClick={() => toggle(id)}
      >
        {label}
        <Icon className="size-3 shrink-0" aria-hidden />
      </button>
    </th>
  );
};
