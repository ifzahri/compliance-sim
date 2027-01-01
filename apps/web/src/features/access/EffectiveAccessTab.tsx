import { useQuery } from '@tanstack/react-query';
import { client } from '../../gateway/client';
import type { Iam } from '../../gateway/interfaces';
import { principalName, scopeName } from '../../shared/scopes';
import { Badge, Card, ErrorNote, Label, Note, words } from '../../shared/ui';
import { useParam } from '../../shared/useParam';
import { AccessGraph } from './AccessGraph';
import { GrantList } from './GrantList';

export function EffectiveAccessTab({ data }: { data: Iam }) {
  const [wanted, setId] = useParam<string>('identity', 'ayu', { replace: true });
  const id = data.principals.some((x) => x.id === wanted) ? wanted : 'ayu';
  const { data: access, error } = useQuery({
    queryKey: ['access', id],
    queryFn: () => client.access.of(id),
  });
  const p = data.principals.find((x) => x.id === id)!;
  const eligible = data.eligible.filter((e) => e.principalId === id);
  return (
    <>
      <ErrorNote error={error} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card title="Identity">
          <Label text="Choose an identity">
            <select className="field" value={id} onChange={(e) => setId(e.target.value)}>
              {data.principals.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </Label>
          <dl className="mt-4 grid grid-cols-[7rem_1fr] gap-y-2">
            <dt className="text-muted">Type</dt>
            <dd>{words(p.type.replace(/([A-Z])/g, ' $1').toLowerCase())}</dd>
            <dt className="text-muted">Description</dt>
            <dd>{p.title}</dd>
            <dt className="text-muted">Status</dt>
            <dd>{p.enabled ? 'Enabled' : <Badge tone="warn">Disabled</Badge>}</dd>
            <dt className="text-muted">Last sign-in</dt>
            <dd>
              {p.lastSignInDays === undefined
                ? '–'
                : p.lastSignInDays === 0
                  ? 'Today'
                  : `${p.lastSignInDays} days ago`}
            </dd>
            <dt className="text-muted">Groups</dt>
            <dd>{p.memberOf?.map((g) => principalName(data, g)).join(', ') || '–'}</dd>
            {p.attachedTo && (
              <>
                <dt className="text-muted">Attached to</dt>
                <dd>{scopeName(data, p.attachedTo)}</dd>
              </>
            )}
          </dl>
          {eligible.map((e) => (
            <div key={e.role} className="mt-4">
              <Note tone="info">
                Can activate <strong>{e.role}</strong> on {scopeName(data, e.scope)} for{' '}
                {e.maxHours} hours through PIM (just-in-time elevation). Approver: {e.approval}.
              </Note>
            </div>
          ))}
        </Card>
        {access && (
          <Card title="Direct and group access">
            <GrantList data={data} grants={access.grants} />
          </Card>
        )}
      </div>
      {access && (
        <>
          {/* Full width, so its labels stay readable. */}
          <Card title="Where this access leads" pad={false}>
            <AccessGraph data={data} principalId={id} access={access} />
          </Card>
          <div className="grid items-start gap-6 empty:hidden lg:grid-cols-2">
            {access.takeovers.map((h) => (
              <Card key={h.to} title={`Reachable through ${scopeName(data, h.resource)}`}>
                <p className="mb-3">
                  {principalName(data, h.from)} has <code>{h.action}</code> ({h.assignmentId}), so
                  can act as <strong>{principalName(data, h.to)}</strong>:
                </p>
                <GrantList data={data} grants={h.grants} />
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  );
}
