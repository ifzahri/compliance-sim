import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import {
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleX,
  Info,
  RefreshCw,
  TriangleAlert,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Score } from '../gateway/interfaces';
import { IconTile } from './icons';
import { TONES } from './constants';
import type { Tone } from './interfaces';

/** A status. For names and ids use Tag, which keeps their exact spelling. */
export const Badge = ({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) => (
  <span
    className={`inline-block rounded px-1.5 text-xs leading-5 font-medium whitespace-nowrap first-letter:uppercase ${TONES[tone]}`}
  >
    {children}
  </span>
);

export const Tag = ({ children }: { children: ReactNode }) => (
  <span className="inline-block max-w-full rounded border border-line bg-white px-1.5 text-xs leading-4.5 text-muted">
    {children}
  </span>
);

const NOTES = {
  info: { box: 'bg-info-wash', icon: <Info className="text-info-icon" /> },
  warn: { box: 'bg-warn-wash', icon: <TriangleAlert className="text-warn-icon" /> },
  bad: { box: 'bg-bad-wash', icon: <CircleAlert className="text-bad-icon" /> },
};

export const Note = ({
  tone,
  role,
  children,
}: {
  tone: keyof typeof NOTES;
  role?: 'alert';
  children: ReactNode;
}) => (
  <div
    role={role}
    className={`flex gap-3 rounded-md px-4 py-3 [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0 ${NOTES[tone].box}`}
  >
    {NOTES[tone].icon}
    <div className="min-w-0">{children}</div>
  </div>
);

const Refresh = () => {
  const queries = useQueryClient();
  const busy = useIsFetching() > 0;
  return (
    <button className="btn" onClick={() => void queries.invalidateQueries()}>
      <RefreshCw className={`size-4 ${busy ? 'animate-spin' : ''}`} aria-hidden />
      Refresh
    </button>
  );
};

export const Page = ({
  title,
  intro,
  actions,
  parent,
  refresh,
  children,
}: {
  title: string;
  intro?: string;
  actions?: ReactNode;
  parent?: { to: string; label: string };
  /** Offered where what is shown can change from outside this tab. */
  refresh?: boolean;
  children: ReactNode;
}) => {
  useEffect(() => {
    document.title = `${title} - Cloud Security Sandbox`;
  }, [title]);
  return (
    <div className="max-w-[100rem] space-y-5 px-4 pt-3 pb-8 md:px-6">
      {title !== 'Tickets' && (
        <nav aria-label="Breadcrumb" className="text-xs">
          <ol className="flex flex-wrap items-center gap-1 text-subtlest">
            {[{ to: '/', label: 'Home' }, ...(parent ? [parent] : [])].map((crumb) => (
              <li key={crumb.to} className="flex items-center gap-1">
                <Link className="btn-link" to={crumb.to}>
                  {crumb.label}
                </Link>
                <ChevronRight className="size-3" aria-hidden />
              </li>
            ))}
            <li aria-current="page" className="min-w-0 truncate">
              {title}
            </li>
          </ol>
        </nav>
      )}
      <header className="space-y-3">
        <div className="min-w-0">
          <h1 className="text-2xl leading-7">{title}</h1>
          {intro && <p className="mt-2 max-w-[65ch] text-muted">{intro}</p>}
        </div>
        {(actions || refresh) && (
          <div className="command-bar">
            {actions}
            {refresh && <Refresh />}
          </div>
        )}
      </header>
      {children}
    </div>
  );
};

export const Card = ({
  title,
  icon,
  aside,
  children,
  pad = true,
}: {
  title?: string;
  icon?: LucideIcon;
  aside?: ReactNode;
  children: ReactNode;
  pad?: boolean;
}) => (
  <section className="card overflow-hidden">
    {title && (
      <div className="card-head">
        <div className="flex min-w-0 items-center gap-2.5">
          {icon && <IconTile icon={icon} />}
          <h2 className="min-w-0 text-base leading-5">{title}</h2>
        </div>
        {aside}
      </div>
    )}
    <div className={pad ? 'p-4' : 'relative overflow-x-auto'}>{children}</div>
  </section>
);

/** Headline counts in one strip. */
export const Stats = ({
  items,
}: {
  items: (readonly [label: string, value: number, select?: () => void, selected?: boolean])[];
}) => (
  <div className="card grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-y-4 overflow-hidden py-4">
    {items.map(([label, value, select, selected]) => (
      <div key={label} className="flex px-2 shadow-[-1px_0_var(--color-line)]">
        {/* Clickable figures filter what is below them. */}
        <button
          className={`flex w-full flex-col justify-between gap-1 rounded-md px-2 py-1 text-left transition-colors duration-150 ${selected ? 'bg-selected' : 'enabled:hover:bg-neutral'} disabled:cursor-default`}
          disabled={!select}
          aria-pressed={select ? Boolean(selected) : undefined}
          onClick={select}
        >
          <span
            className={`text-xs ${select ? 'text-brand underline underline-offset-2' : 'text-muted'}`}
          >
            {label}
          </span>
          <span className="text-2xl leading-7 font-bold tabular-nums">
            {value.toLocaleString()}
          </span>
        </button>
      </div>
    ))}
  </div>
);

export const ErrorNote = ({ error }: { error: Error | null | undefined }) =>
  error ? (
    <Note tone="bad" role="alert">
      {error.message}
    </Note>
  ) : null;

export const Loading = ({ error }: { error?: Error | null }) => {
  const queries = useQueryClient();
  return (
    <div className="max-w-7xl px-4 py-6 md:px-6">
      {error ? (
        <div className="space-y-3">
          <h2 className="text-xl leading-6">Could not load this</h2>
          <ErrorNote error={error} />
          <button className="btn" onClick={() => void queries.refetchQueries()}>
            Try again
          </button>
        </div>
      ) : (
        <div role="status" className="space-y-3">
          <span className="sr-only">Loading…</span>
          <div className="skeleton h-7 w-48 max-w-full" />
          <div className="skeleton h-5 w-96 max-w-full" />
          <div className="skeleton mt-6 h-40" />
        </div>
      )}
    </div>
  );
};

export const Label = ({ text, children }: { text: string; children: ReactNode }) => (
  <label className="block">
    <span className="mb-1 block text-xs font-semibold text-muted">{text}</span>
    {children}
  </label>
);

export function Dialog({
  title,
  onClose,
  dirty,
  children,
}: {
  title: string;
  onClose: () => void;
  /** Something was typed or chosen, so closing asks first. */
  dirty?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    ref.current?.querySelector<HTMLElement>('input, select, textarea')?.focus();
  }, []);
  const close = () => {
    if (!dirty || window.confirm('Discard your changes?')) ref.current?.close();
  };
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      aria-label={title}
      className="panel m-0 ml-auto h-dvh max-h-dvh w-full max-w-xl p-0 text-ink shadow-overlay"
    >
      <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
        <h2 className="min-w-0 text-xl leading-6 break-words">{title}</h2>
        <button aria-label="Close" className="icon-button -my-1 -mr-2" onClick={close}>
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-4 [&>*]:shrink-0">
        {children}
      </div>
    </dialog>
  );
}

/** Main action last, on the right. */
export const DialogActions = ({ children }: { children: ReactNode }) => (
  <div className="sticky -bottom-4 -mx-6 mt-auto -mb-4 flex flex-wrap justify-end gap-2 border-t border-line bg-white px-6 py-4">
    {children}
  </div>
);

export const Tabs = <T extends string>({
  value,
  options,
  onChange,
  children,
}: {
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
  /** What the selected tab shows. */
  children: ReactNode;
}) => {
  const base = useId();
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = options.findIndex(([id]) => id === value);
    const last = options.length - 1;
    const next = {
      ArrowRight: at === last ? 0 : at + 1,
      ArrowLeft: at === 0 ? last : at - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onChange(options[next]![0]);
    (event.currentTarget.children[next] as HTMLElement).focus();
  };
  return (
    <div className="space-y-5">
      <div
        role="tablist"
        onKeyDown={move}
        className="flex gap-x-4 overflow-x-auto shadow-[inset_0_-1px_var(--color-line)] max-md:flex-wrap"
      >
        {options.map(([id, label]) => (
          <button
            key={id}
            id={`${base}-${id}`}
            role="tab"
            aria-selected={id === value}
            aria-controls={`${base}-panel`}
            tabIndex={id === value ? 0 : -1}
            onClick={() => onChange(id)}
            className={`border-b-2 py-2 font-medium whitespace-nowrap transition-colors duration-150 focus-visible:-outline-offset-2 max-md:min-h-11 ${id === value ? 'border-brand text-brand' : 'border-transparent text-muted hover:border-line hover:text-ink'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${base}-panel`}
        aria-labelledby={`${base}-${value}`}
        className="space-y-5"
      >
        {children}
      </div>
    </div>
  );
};

export const ScoreCard = ({ score, stale }: { score: Score; stale?: boolean }) => (
  <Card
    title={`Score: ${score.total}/100`}
    aside={
      <Badge tone={score.passed ? 'good' : 'warn'}>
        {score.passed ? 'Passed' : 'Not passed yet'}
      </Badge>
    }
  >
    {stale && (
      <div className="mb-4">
        <Note tone="warn">Out of date: the sandbox changed. Submit again for a new score.</Note>
      </div>
    )}
    <div className="grid gap-6 lg:grid-cols-3">
      {score.sections.map((s) => (
        <div key={s.name}>
          <h3 className="mb-3 flex justify-between gap-2 border-b border-line pb-2">
            {s.name}
            <span className="font-normal text-muted tabular-nums">
              {s.points}/{s.max}
            </span>
          </h3>
          <ul className="space-y-2">
            {s.checks.length === 0 && <li className="text-muted">Nothing recorded yet.</li>}
            {s.checks.map((c) => (
              <li key={c.label} className="flex gap-2">
                {c.ok ? (
                  <CircleCheck className="mt-0.5 size-4 shrink-0 text-good-icon" aria-hidden />
                ) : (
                  <CircleX className="mt-0.5 size-4 shrink-0 text-bad-icon" aria-hidden />
                )}
                <span className="min-w-0">
                  <span className="sr-only">{c.ok ? 'Pass: ' : 'Fail: '}</span>
                  {c.label}
                  {c.detail && <span className="block text-muted">{c.detail}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  </Card>
);
export const words = (s: string) => s.replaceAll('-', ' ').replace(/^./, (c) => c.toUpperCase());
