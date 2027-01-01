import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useIam, usePolicy } from '../gateway/hooks';
import { NAV_GROUPS } from './constants';
import type { Result } from './interfaces';

/** Jumps to a page, resource, identity or guardrail. "/" focuses it. */
export function GlobalSearch() {
  const { data: iam } = useIam();
  const { data: policy } = usePolicy();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const focus = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input, textarea, select, dialog');
      if (e.key !== '/' || typing) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener('keydown', focus);
    return () => window.removeEventListener('keydown', focus);
  }, []);

  const resources = new Map(
    [...(iam?.resources ?? []), ...(policy?.resources ?? [])].map((r) => [r.id, r]),
  );
  const pages: Result[] = NAV_GROUPS.flatMap((g) =>
    g.items.map((item): Result => ({ kind: 'Page', to: item[0], label: item[1] })),
  );
  const all: Result[] = [
    ...pages,
    ...[...resources.values()].map((r) => ({
      kind: 'Resource',
      label: r.name,
      to: `/resources?q=${encodeURIComponent(r.name)}`,
    })),
    ...(iam?.principals ?? []).map((p) => ({
      kind: 'Identity',
      label: p.name,
      to: `/iam?tab=people&identity=${encodeURIComponent(p.id)}`,
    })),
    ...(policy?.guardrails ?? []).map((g) => ({
      kind: 'Guardrail',
      label: g.definition.displayName,
      to: `/policies/${g.id}`,
    })),
  ];
  const term = q.trim();
  const matches = term
    ? all.filter((r) => r.label.toLowerCase().includes(term.toLowerCase()))
    : pages;
  const found = term ? matches.slice(0, 8) : pages;
  if (term)
    found.push({
      kind: 'Frameworks',
      label: `Search NIST controls for "${term}"`,
      to: `/frameworks?framework=nist-800-53&q=${encodeURIComponent(term)}`,
    });

  const go = (result: Result) => {
    setQ('');
    setOpen(false);
    input.current?.blur();
    void navigate(result.to);
  };

  return (
    <div className="relative w-full max-w-xl max-lg:order-last lg:mx-auto">
      <Search
        className="pointer-events-none absolute top-2 left-2.5 size-4 text-subtlest"
        aria-hidden
      />
      <input
        ref={input}
        role="combobox"
        aria-label="Search portal"
        aria-expanded={open}
        aria-controls="search-results"
        aria-activedescendant={open && found[at] ? `search-${at}` : undefined}
        autoComplete="off"
        className="field pr-8 pl-8"
        placeholder="Search"
        value={q}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setQ(e.target.value);
          setAt(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setAt((n) => (n + 1) % Math.max(found.length, 1));
          else if (e.key === 'ArrowUp')
            setAt((n) => (n - 1 + found.length) % Math.max(found.length, 1));
          else if (e.key === 'Enter' && found[at]) go(found[at]);
          else if (e.key === 'Escape') input.current?.blur();
          else return;
          e.preventDefault();
        }}
      />
      <kbd className="pointer-events-none absolute top-1.5 right-2 rounded border border-line px-1.5 text-xs text-subtlest max-md:hidden">
        /
      </kbd>
      {open && (
        <ul
          id="search-results"
          role="listbox"
          aria-label="Search results"
          className="absolute top-10 right-0 left-0 z-40 max-h-96 overflow-auto rounded-md bg-white py-1 shadow-overlay"
        >
          {found.map((r, i) => (
            <li
              key={r.kind + r.to}
              id={`search-${i}`}
              role="option"
              aria-selected={i === at}
              className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-1.5 ${i === at ? 'bg-selected text-brand' : ''}`}
              // Keeps focus in the input, so the list is still there when the click lands.
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setAt(i)}
              onClick={() => go(r)}
            >
              <span className="min-w-0 truncate">{r.label}</span>
              <span className="shrink-0 text-xs text-subtlest">{r.kind}</span>
            </li>
          ))}
          {term && matches.length > 8 && (
            <li className="px-3 py-1.5 text-xs text-subtlest">
              {matches.length - 8} more. Keep typing to narrow them.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
