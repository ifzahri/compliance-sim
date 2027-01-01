import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { client } from '../../gateway/client';
import type { Framework } from '../../gateway/interfaces';
import { download } from '../../shared/download';
import { notify } from '../../shared/toast';
import { Badge, Card, Loading, Page, Stats, Tabs } from '../../shared/ui';
import { useParam } from '../../shared/useParam';
import { ControlDialog } from './ControlDialog';
import { assignCommand, filterControls, toCsv } from './inventory';
import { COVERAGE } from './constants';
import type { CoverageFilter } from './interfaces';

const Notes = ({ framework: f }: { framework: Framework }) => (
  <p className="text-muted">
    {f.officialTitles
      ? 'Official NIST titles. '
      : 'Our own short titles; the official wording is copyrighted. '}
    {!f.complete && 'Only the recommendations Microsoft lists. '}
    <a className="btn-link" href={f.url} target="_blank" rel="noreferrer">
      Official source
    </a>
  </p>
);

const AssignInAzure = ({ framework }: { framework: Framework }) => (
  <Card title="Use it in Azure">
    <div className="space-y-3">
      <p>Trial mode: reports compliance, blocks nothing.</p>
      {framework.initiatives.map((i) => (
        <div key={i.id}>
          <p className="mb-1 font-medium">
            {i.displayName} <span className="font-normal text-muted">version {i.version}</span>
          </p>
          <pre className="code-block break-words whitespace-pre-wrap">{assignCommand(i)}</pre>
          <button
            className="btn mt-1"
            onClick={() =>
              navigator.clipboard.writeText(assignCommand(i)).then(
                () => notify('Command copied.'),
                () => notify('Could not copy. Select the command and copy it.', { bad: true }),
              )
            }
          >
            Copy command
          </button>
          {i.needsIdentity && (
            <p className="mt-1 text-muted">
              Needs a managed identity, which has no permissions until you grant them.
            </p>
          )}
        </div>
      ))}
    </div>
  </Card>
);

function Inventory({ framework }: { framework: Framework }) {
  const [q, setQ] = useParam<string>('q', '', { replace: true });
  const [group, setGroup] = useParam<string>('group', '', { replace: true });
  const [coverage, setCoverage] = useParam<CoverageFilter>('coverage', '', { replace: true });
  const [limit, setLimit] = useState(100);
  const [open, setOpen] = useState<string>();
  const { data, error } = useQuery({
    queryKey: ['framework', framework.id],
    queryFn: () => client.frameworks.controls(framework.id),
  });
  if (!data) return <Loading error={error} />;
  const shown = filterControls(data, { q, group, coverage });
  const count = (filter: CoverageFilter) =>
    filterControls(data, { q: '', group: '', coverage: filter }).length;
  // Clicking a figure filters the controls; clicking it again shows them all.
  const tile = (label: string, key: Exclude<CoverageFilter, ''>) =>
    [label, count(key), () => setCoverage(coverage === key ? '' : key), coverage === key] as const;
  return (
    <>
      <Notes framework={framework} />
      <Stats
        items={[
          tile('Checked by Azure Policy', 'policy'),
          tile('Manual attestation only', 'attestation'),
          tile('No Azure mapping', 'none'),
          tile('Linked to a sandbox guardrail', 'sandbox'),
        ]}
      />
      <AssignInAzure framework={framework} />
      <Card
        title={`Controls (${shown.length} of ${data.length})`}
        pad={false}
        aside={
          <div className="flex flex-wrap gap-2">
            <input
              className="field sm:w-56"
              aria-label="Search controls"
              placeholder="Search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <select
              className="field sm:w-52"
              aria-label="Group"
              value={group}
              onChange={(e) => setGroup(e.target.value)}
            >
              <option value="">All groups</option>
              {[...new Set(data.map((c) => c.group))].map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
            <select
              className="field sm:w-48"
              aria-label="Coverage"
              value={coverage}
              onChange={(e) => setCoverage(e.target.value as CoverageFilter)}
            >
              <option value="">Any coverage</option>
              {Object.entries(COVERAGE).map(([value, { label }]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
              <option value="sandbox">Sandbox guardrail</option>
            </select>
            <button
              className="btn"
              onClick={() =>
                download(`${framework.id}-inventory.csv`, 'text/csv', toCsv(framework, shown))
              }
            >
              Download CSV ({shown.length} rows)
            </button>
          </div>
        }
      >
        <table className="data-table stack table-fixed md:min-w-4xl">
          <thead>
            <tr>
              <th className="w-[12%]">Control</th>
              <th>Title</th>
              <th className="w-[18%]">Azure coverage</th>
              <th className="w-[10%]">Policies</th>
              <th className="w-[18%]">Sandbox guardrails</th>
            </tr>
          </thead>
          <tbody>
            {shown.slice(0, limit).map((c) => (
              <tr key={c.id}>
                <td className="whitespace-nowrap">
                  <button className="btn-link" onClick={() => setOpen(c.id)}>
                    {c.id}
                  </button>
                </td>
                <td>
                  {c.title}
                  <span className="block text-xs text-muted">{c.group}</span>
                </td>
                <td data-label="Azure coverage">
                  <Badge tone={COVERAGE[c.coverage].tone}>{COVERAGE[c.coverage].label}</Badge>
                </td>
                <td data-label="Policies">{c.policies.length + c.attestations}</td>
                <td data-label="Sandbox guardrails">
                  {c.guardrails === 0 ? (
                    <span className="text-muted">None</span>
                  ) : (
                    `${c.assigned} of ${c.guardrails} assigned`
                  )}
                  {c.nonCompliant > 0 && (
                    <span className="block text-bad">{c.nonCompliant} non-compliant</span>
                  )}
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={5} className="text-muted">
                  No matches.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {shown.length > limit && (
          <div className="border-t border-line px-4 py-3">
            <button className="btn" onClick={() => setLimit(limit + 100)}>
              Show more ({shown.length - limit} left)
            </button>
          </div>
        )}
      </Card>
      {open && (
        <ControlDialog framework={framework} controlId={open} onClose={() => setOpen(undefined)} />
      )}
    </>
  );
}

export function FrameworksPage() {
  const { data, error } = useQuery({ queryKey: ['frameworks'], queryFn: client.frameworks.list });
  const [params, setParams] = useSearchParams();
  const selected = params.get('framework');
  // Filters belong to one framework, so choosing another starts clean.
  const setSelected = (id: string) => setParams({ framework: id });
  const framework = data?.find((f) => f.id === selected) ?? data?.[0];
  if (!data || !framework) return <Loading error={error} />;
  return (
    <Page
      title="Frameworks"
      intro="A linked policy is partial evidence, not proof a control is met."
    >
      <Tabs
        value={framework.id}
        onChange={setSelected}
        options={data.map((f) => [f.id, `${f.name} ${f.version} (${f.total})`] as const)}
      >
        <Inventory key={framework.id} framework={framework} />
      </Tabs>
    </Page>
  );
}
