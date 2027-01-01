import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { client } from '../../gateway/client';
import type { LibraryPolicy } from '../../gateway/interfaces';
import { Badge, Card, Dialog, ErrorNote } from '../../shared/ui';
import { ScfLinks } from './ScfLinks';

export function LibraryTab() {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [open, setOpen] = useState<LibraryPolicy>();
  const [limit, setLimit] = useState(50);
  const found = useQuery({
    queryKey: ['library', q, category, limit],
    placeholderData: (p) => p,
    queryFn: () => client.policy.library(q, category, limit),
  });
  return (
    <Card
      title="Microsoft built-in policies"
      pad={false}
      aside={
        <div className="flex gap-2">
          <input
            className="field"
            aria-label="Search policies"
            placeholder="Search policies"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(50);
            }}
          />
          <select
            className="field"
            aria-label="Category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setLimit(50);
            }}
          >
            <option value="">All categories</option>
            {found.data?.categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      }
    >
      {found.error && (
        <div className="px-4 pb-3">
          <ErrorNote error={found.error} />
        </div>
      )}
      <p className="px-4 pb-3 text-muted">
        {found.data
          ? found.data.total === 0
            ? 'No policies match. Clear the search or choose another category.'
            : `${found.data.items.length} of ${found.data.total} shown. Reference only.`
          : 'Loading…'}
      </p>
      <table className="data-table stack table-fixed md:min-w-4xl">
        <thead>
          <tr>
            <th className="w-[46%]">Policy</th>
            <th className="w-[20%]">Category</th>
            <th className="w-[12%]">Version</th>
            <th>SCF candidates</th>
          </tr>
        </thead>
        <tbody>
          {found.data?.items.map((p) => (
            <tr key={p.id}>
              <td>
                <button className="btn-link text-left" onClick={() => setOpen(p)}>
                  {p.displayName}
                </button>
                {p.deprecated && (
                  <span className="ml-2">
                    <Badge tone="warn">Deprecated</Badge>
                  </span>
                )}
              </td>
              <td data-label="Category">{p.category}</td>
              <td data-label="Version" className="break-words">
                {p.version}
              </td>
              <td data-label="SCF candidates">
                <ScfLinks links={p.scf} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {found.data && found.data.items.length < found.data.total && (
        <div className="border-t border-line px-4 py-3">
          <button className="btn" onClick={() => setLimit(limit + 50)}>
            Load more
          </button>
        </div>
      )}
      {open && (
        <Dialog title={open.displayName} onClose={() => setOpen(undefined)}>
          <p>{open.description}</p>
          <p className="text-muted">{open.file}</p>
          <pre className="code-block max-h-96">{JSON.stringify(open.policyRule, null, 2)}</pre>
        </Dialog>
      )}
    </Card>
  );
}
