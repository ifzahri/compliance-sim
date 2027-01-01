import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { client } from '../../gateway/client';
import type { Iam } from '../../gateway/interfaces';
import { allScopes } from '../../shared/scopes';
import { Badge, Card, ErrorNote, Label, Note } from '../../shared/ui';
import { GrantList } from './GrantList';
import { EXAMPLES } from './constants';
import { ScopeSelect } from './ScopeSelect';

export function CheckActionTab({ data }: { data: Iam }) {
  const [q, setQ] = useState({
    principalId: 'eka',
    plane: 'data' as 'control' | 'data',
    action: EXAMPLES[3][1] as string,
    scope: data.resources.find((r) => r.name === 'stdataprod')?.id ?? allScopes(data)[0]!,
  });
  const check = useQuery({
    queryKey: ['check', q],
    enabled: q.action.length >= 3,
    placeholderData: keepPreviousData,
    queryFn: () => client.access.check(q),
  });
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Card title="Question">
        <div className="space-y-4">
          <Label text="Can">
            <select
              className="field"
              value={q.principalId}
              onChange={(e) => setQ({ ...q, principalId: e.target.value })}
            >
              {data.principals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Label>
          <Label text="Common actions">
            <select
              className="field"
              value={EXAMPLES.findIndex((e) => e[1] === q.action)}
              onChange={(e) => {
                const x = EXAMPLES[Number(e.target.value)];
                if (x) setQ({ ...q, plane: x[0], action: x[1] });
              }}
            >
              <option value={-1}>Custom action</option>
              {EXAMPLES.map((e, i) => (
                <option key={e[1]} value={i}>
                  {e[2]}
                </option>
              ))}
            </select>
          </Label>
          <Label text="Action">
            <input
              className="field font-mono text-xs"
              value={q.action}
              onChange={(e) => setQ({ ...q, action: e.target.value })}
            />
          </Label>
          <Label text="Plane">
            <select
              className="field"
              value={q.plane}
              onChange={(e) => setQ({ ...q, plane: e.target.value as 'control' | 'data' })}
            >
              <option value="control">Control plane (actions)</option>
              <option value="data">Data plane (dataActions)</option>
            </select>
          </Label>
          <p className="text-xs text-subtlest">
            The control plane manages resources. The data plane reads what is inside them.
          </p>
          <Label text="On">
            <ScopeSelect data={data} value={q.scope} onChange={(scope) => setQ({ ...q, scope })} />
          </Label>
        </div>
      </Card>
      <Card title="Answer">
        <ErrorNote error={check.error} />
        {q.action.length < 3 && <p className="mb-3 text-muted">Type at least 3 characters.</p>}
        {check.data && (
          <div className={`space-y-3 ${check.isPlaceholderData ? 'opacity-60' : ''}`}>
            {!check.data.recognised && (
              <Note tone="warn">
                No role mentions this kind of action on the {q.plane} plane. Check the spelling and
                the plane.
              </Note>
            )}
            <Badge tone={check.data.allowed ? 'warn' : 'neutral'}>
              {check.data.allowed ? 'Allowed' : 'Not allowed'}
            </Badge>
            {check.data.allowed ? (
              <GrantList data={data} grants={check.data.grants} />
            ) : (
              <p>No role assignment grants it.</p>
            )}
            <p className="text-muted">Excludes managed identities. See Effective access.</p>
          </div>
        )}
      </Card>
    </div>
  );
}
