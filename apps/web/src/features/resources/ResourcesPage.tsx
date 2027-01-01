import { useState } from 'react';

import { useIam, usePolicy } from '../../gateway/hooks';
import { scopeName } from '../../shared/scopes';
import { IconTile, resourceIcon } from '../../shared/icons';
import { SortHeader, useSort } from '../../shared/sort';
import { Card, Dialog, Loading, Page, Tag } from '../../shared/ui';
import { useParam } from '../../shared/useParam';

export function ResourcesPage() {
  const { data: iam, error } = useIam();
  const { data: policy } = usePolicy();
  const [open, setOpen] = useState<string>();
  const [filter, setFilter] = useParam<string>('q', '', { replace: true });
  const all = new Map(
    [...(iam?.resources ?? []), ...(policy?.resources ?? [])].map((r) => [r.id, r]),
  );
  const purpose = new Map((iam?.resources ?? []).map((r) => [r.id, r.purpose]));
  const config = policy?.resources.find((r) => r.id === open);
  const q = filter.trim().toLowerCase();
  const shown = [...all.values()].filter((r) =>
    `${r.name} ${r.type} ${r.id} ${purpose.get(r.id) ?? ''}`.toLowerCase().includes(q),
  );
  const table = useSort(shown, {
    name: (r) => r.name,
    type: (r) => r.type,
    group: (r) => r.id.split('/')[4] ?? '',
  });
  if (!iam || !policy) return <Loading error={error} />;
  return (
    <Page title="Resources">
      <div className="flex flex-wrap items-center gap-3">
        <input
          className="field max-w-72"
          aria-label="Filter resources"
          placeholder="Filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <span className="text-muted" role="status">
          {shown.length} of {all.size} resources. Policy checks {policy.resources.length} of them.
        </span>
      </div>
      {shown.length === 0 && (
        <p className="text-muted">
          No resource matches.{' '}
          <button className="btn-link" onClick={() => setFilter('')}>
            Clear the filter
          </button>
        </p>
      )}
      {iam.subscriptions.map((s) => {
        const rows = table.sorted.filter((r) => r.id.includes(s.id));
        if (!rows.length) return null;
        return (
          <Card key={s.id} title={s.name} pad={false}>
            <table className="data-table stack table-fixed md:min-w-5xl">
              <thead>
                <tr>
                  <SortHeader id="name" label="Name" className="w-[16%]" {...table} />
                  <SortHeader id="type" label="Type" className="w-[28%]" {...table} />
                  <SortHeader id="group" label="Resource group" className="w-[15%]" {...table} />
                  <th>Used for</th>
                  <th className="w-[13%]">Identity</th>
                  <th className="w-[11%]">Configuration</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const identity = iam.principals.find((p) => p.attachedTo === r.id);
                  return (
                    <tr key={r.id}>
                      <td className="font-medium">
                        <span className="flex items-start gap-2.5">
                          <IconTile icon={resourceIcon(r.type)} />
                          <span className="min-w-0 break-words">{r.name}</span>
                        </span>
                      </td>
                      <td data-label="Type" className="break-words">
                        {r.type}
                      </td>
                      <td data-label="Resource group">{r.id.split('/')[4]}</td>
                      <td data-label="Used for">{purpose.get(r.id) ?? '–'}</td>
                      <td data-label="Identity">{identity ? <Tag>{identity.name}</Tag> : '–'}</td>
                      <td data-label="Configuration">
                        {policy.resources.some((x) => x.id === r.id) ? (
                          <button
                            className="btn-link"
                            aria-label={`View JSON for ${r.name}`}
                            onClick={() => setOpen(r.id)}
                          >
                            View JSON
                          </button>
                        ) : (
                          '–'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        );
      })}
      {config && (
        <Dialog title={scopeName(iam, config.id)} onClose={() => setOpen(undefined)}>
          <pre className="code-block max-h-96">
            {JSON.stringify(
              { type: config.type, sku: config.sku, properties: config.properties },
              null,
              2,
            )}
          </pre>
        </Dialog>
      )}
    </Page>
  );
}
