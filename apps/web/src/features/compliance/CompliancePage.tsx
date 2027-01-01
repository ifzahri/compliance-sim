import { useRef, useState, type ReactNode } from 'react';
import { useIam, usePolicy } from '../../gateway/hooks';
import type { Policy } from '../../gateway/interfaces';
import { Legend, Meter, StackedBar } from '../../shared/charts';
import { scopeName } from '../../shared/scopes';
import { Badge, Card, Loading, Page, Stats, Tabs } from '../../shared/ui';
import { checkRows, compliance, statusOf, totalsByDomain } from './summary';
import { STATUSES, DOMAIN_STATUSES } from './constants';
import type { Status } from './interfaces';

const Score = ({
  title,
  percent,
  children,
}: {
  title: string;
  percent: number | null;
  children: ReactNode;
}) => (
  <Card title={title}>
    <p className="mb-3 text-[2rem] leading-9 font-bold">{percent === null ? '–' : `${percent}%`}</p>
    <Meter value={(percent ?? 0) / 100} label={title} />
    <div className="mt-3 space-y-1">{children}</div>
  </Card>
);

function StatusTable({
  data,
  names,
  status,
  setStatus,
}: {
  data: Policy;
  names: (id: string) => string;
  status: Status;
  setStatus: (s: Status) => void;
}) {
  const { counts } = compliance(data.resources);
  const shown = data.resources.filter((r) => statusOf(r.verdicts) === status);
  const rows = checkRows({ ...data, resources: shown }).filter(
    ({ verdict }) => verdict.state === status,
  );
  const label = STATUSES.find((s) => s.id === status)!.label;
  const uncovered = status === 'NotCovered';
  return (
    <Card title={`${label} resources`} pad={false}>
      <div className="px-4">
        <Tabs
          value={status}
          onChange={setStatus}
          options={STATUSES.map((s) => [s.id, `${s.label} (${counts[s.id]})`] as const)}
        >
          <div className="relative -mx-4 overflow-x-auto">
            <table className="data-table stack table-fixed md:min-w-lg">
              <thead>
                <tr>
                  <th className="w-2/5">Resource</th>
                  <th>{uncovered ? 'Type' : 'Guardrail'}</th>
                  {!uncovered && <th className="w-24">Mode</th>}
                </tr>
              </thead>
              <tbody>
                {uncovered
                  ? shown.map((r) => (
                      <tr key={r.id}>
                        <td className="break-words">{names(r.id)}</td>
                        <td data-label="Type" className="break-words">
                          {r.type}
                        </td>
                      </tr>
                    ))
                  : rows.map(({ resource: r, verdict: v, guardrail: g }) => {
                      const mode = data.assignments.find((a) => a.id === v.assignmentId)?.mode;
                      return (
                        <tr key={`${r.id}${v.assignmentId}`}>
                          <td className="break-words">{names(r.id)}</td>
                          <td data-label="Guardrail">{g.definition.displayName}</td>
                          <td data-label="Mode">
                            <Badge tone={mode === 'deny' ? 'good' : 'warn'}>{mode}</Badge>
                          </td>
                        </tr>
                      );
                    })}
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={uncovered ? 2 : 3} className="text-muted">
                      None.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Tabs>
      </div>
    </Card>
  );
}

export function CompliancePage() {
  const { data, error } = usePolicy();
  const { data: iam } = useIam();
  const [status, setStatus] = useState<Status>('NonCompliant');
  const table = useRef<HTMLDivElement>(null);
  const show = (next: Status) => {
    setStatus(next);
    table.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  if (!data || !iam) return <Loading error={error} />;
  const rows = checkRows(data);
  const domains = totalsByDomain(rows);
  const widest = Math.max(1, ...domains.map((d) => d.NonCompliant + d.Compliant + d.Exempt));
  const bad = rows.filter(({ verdict }) => verdict.state === 'NonCompliant');
  const { counts, covered, passing, percent } = compliance(data.resources);
  const total = data.resources.length;
  const { secureScore } = data;
  return (
    <Page
      title="Compliance"
      refresh
      intro="Deny blocks new deployments. It does not fix existing resources."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Compliance score">
          <p className="mb-3 text-[2rem] leading-9 font-bold">
            {covered} of {total}{' '}
            <span className="text-base font-normal text-muted">resources checked</span>
          </p>
          <Meter value={total ? covered / total : 0} label="Resources checked" />
          <p className="mt-3">
            {covered
              ? `${percent}% of checked resources comply or are exempt (${passing} of ${covered})`
              : 'No checks yet'}
          </p>
        </Card>
        <Score title="Secure score" percent={secureScore.percent}>
          <p className="text-muted">Sandbox estimate, not Microsoft Defender&apos;s figure</p>
        </Score>
      </div>

      <Stats
        items={[
          ['Checks', rows.length],
          ['Non-compliant checks', bad.length],
          ['Resources affected', counts.NonCompliant],
        ]}
      />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card title="Resources by status">
          <StackedBar
            label="Resources"
            of={total || 1}
            segments={STATUSES.map((s) => ({ ...s, value: counts[s.id] }))}
          />
          <ul className="mt-3 divide-y divide-line">
            {STATUSES.map((s) => (
              <li key={s.id}>
                <button
                  className={`flex w-full items-center gap-2 rounded px-2 py-2 text-left transition-colors duration-150 ${status === s.id ? 'bg-selected' : 'hover:bg-neutral'}`}
                  aria-pressed={status === s.id}
                  onClick={() => show(s.id)}
                >
                  <span className="size-2.5 rounded-xs" style={{ background: s.color }} />
                  <span className="flex-1">{s.label}</span>
                  <span className="font-semibold tabular-nums">{counts[s.id]}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Secure score by control">
          <ul className="space-y-3">
            {secureScore.controls.map((c) => (
              <li key={c.id}>
                <div className="mb-1 flex flex-wrap justify-between gap-x-3">
                  <span>{c.name}</span>
                  <span className="text-muted tabular-nums">
                    {c.healthy} of {c.total} healthy ·{' '}
                    {Number(((c.max * c.healthy) / c.total).toFixed(1))} of {c.max} points
                  </span>
                </div>
                <Meter value={c.healthy / c.total} label={c.name} />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-muted">
            Resource settings are fixed here, so only access and permissions can change.
          </p>
        </Card>
      </div>

      <Card title="Checks by candidate SCF domain">
        {domains.every((d) => d.domain === 'Unmapped') ? (
          <p className="text-muted">
            {domains.length ? 'None of these checks has a candidate SCF domain.' : 'No checks yet.'}
          </p>
        ) : (
          <>
            <Legend segments={DOMAIN_STATUSES} />
            <ul className="mt-3 space-y-2">
              {domains.map((d) => (
                <li key={d.domain} className="flex items-center gap-3">
                  <span className="w-20 shrink-0 text-xs text-muted">{d.domain}</span>
                  <div className="min-w-0 flex-1">
                    <StackedBar
                      label={d.domain}
                      of={widest}
                      segments={DOMAIN_STATUSES.map((s) => ({ ...s, value: d[s.id] }))}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right text-xs tabular-nums">
                    {d.NonCompliant + d.Compliant + d.Exempt}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-muted">
              A check can count in several domains. Not an SCF assessment.
            </p>
          </>
        )}
      </Card>

      <div ref={table} className="scroll-mt-16">
        <StatusTable
          data={data}
          names={(id) => scopeName(iam, id)}
          status={status}
          setStatus={setStatus}
        />
      </div>
    </Page>
  );
}
