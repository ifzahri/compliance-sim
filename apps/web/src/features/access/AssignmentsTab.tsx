import { useState } from 'react';
import { client } from '../../gateway/client';
import { useAction } from '../../gateway/hooks';
import type { Iam } from '../../gateway/interfaces';
import { principalName, scopeName } from '../../shared/scopes';
import { SortHeader, useSort } from '../../shared/sort';
import { IconTile, principalIcon } from '../../shared/icons';
import { notify } from '../../shared/toast';
import { Badge, Card, words } from '../../shared/ui';
import { SEVERITY } from '../../shared/constants';

export function AssignmentsTab({ data, onRecord }: { data: Iam; onRecord: (id: string) => void }) {
  const [filter, setFilter] = useState('');
  const remove = useAction(
    client.access.remove,
    (removed) => notify(`Removed ${removed.role} (${removed.id}).`),
    (error) => notify(error.message, { bad: true }),
  );
  const rows = data.assignments.filter((a) =>
    `${a.id} ${principalName(data, a.principalId)} ${a.role} ${scopeName(data, a.scope)}`
      .toLowerCase()
      .includes(filter.toLowerCase()),
  );
  const table = useSort(rows, {
    id: (a) => a.id,
    identity: (a) => principalName(data, a.principalId),
    role: (a) => a.role,
    scope: (a) => scopeName(data, a.scope),
  });
  return (
    <>
      <Card
        title="Role assignments"
        pad={false}
        aside={
          <input
            className="field max-w-64"
            aria-label="Filter assignments"
            placeholder="Filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        }
      >
        <table className="data-table stack md:min-w-4xl">
          <thead>
            <tr>
              <SortHeader id="id" label="ID" {...table} />
              <SortHeader id="identity" label="Identity" {...table} />
              <SortHeader id="role" label="Role" {...table} />
              <SortHeader id="scope" label="Scope" {...table} />
              <th>Note</th>
              <th>Finding</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {table.sorted.map((a) => {
              const p = data.principals.find((x) => x.id === a.principalId);
              const f = data.findings.find((x) => x.assignmentId === a.id);
              return (
                <tr key={a.id}>
                  <td className="font-mono text-xs leading-5 whitespace-nowrap text-muted">
                    {a.id}
                  </td>
                  <td data-label="Identity">
                    <span className="flex items-start gap-2.5">
                      <IconTile icon={principalIcon(p?.type)} />
                      <span className="min-w-0">
                        <span className="block font-medium">{p?.name ?? 'Identity not found'}</span>
                        <span className="block text-muted">{p?.title ?? a.principalId}</span>
                      </span>
                    </span>
                  </td>
                  <td data-label="Role">{a.role}</td>
                  <td data-label="Scope">{scopeName(data, a.scope)}</td>
                  <td data-label="Note" className="text-muted">
                    {a.note ?? '–'}
                  </td>
                  <td data-label="Finding">
                    {f ? <Badge tone={SEVERITY[f.severity]}>{words(f.severity)}</Badge> : '–'}
                  </td>
                  <td className="space-x-3 text-right whitespace-nowrap">
                    <button
                      className="btn-link"
                      aria-label={`Record finding for ${a.id}`}
                      onClick={() => onRecord(a.id)}
                    >
                      {f ? 'Edit finding' : 'Record finding'}
                    </button>
                    <button
                      className="btn-link-danger"
                      aria-label={`Remove ${a.id}`}
                      disabled={remove.isPending}
                      onClick={() =>
                        window.confirm(
                          `Remove ${a.role} from ${principalName(data, a.principalId)} at ${scopeName(data, a.scope)}?`,
                        ) && remove.mutate(a.id)
                      }
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="text-muted">
                  No assignments match the filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </>
  );
}
