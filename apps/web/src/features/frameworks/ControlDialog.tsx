import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { client } from '../../gateway/client';
import type { Framework, FrameworkControlDetail } from '../../gateway/interfaces';
import { Badge, Dialog, Loading, Tag } from '../../shared/ui';
import { COVERAGE, EFFECTS } from './constants';

const Policies = ({ title, items }: { title: string; items: FrameworkControlDetail['policies'] }) =>
  items.length > 0 && (
    <section>
      <h3 className="mb-2 font-semibold">
        {title} ({items.length})
      </h3>
      <ul className="space-y-3">
        {items.map((p) => (
          <li key={p.id} className="rounded-md border border-line p-3">
            <a className="btn-link" href={p.url} target="_blank" rel="noreferrer">
              {p.displayName}
            </a>
            <p className="mt-1">{p.description}</p>
            <p className="mt-2 flex flex-wrap gap-1">
              {!p.manual && <Tag>{p.service}</Tag>}
              {p.effects.map((e) => (
                <Tag key={e}>{EFFECTS[e] ?? e}</Tag>
              ))}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );

const Guardrails = ({ items }: { items: FrameworkControlDetail['guardrails'] }) =>
  items.length > 0 && (
    <section>
      <h3 className="mb-2 font-semibold">In this sandbox ({items.length})</h3>
      <ul className="space-y-2">
        {items.map((g) => (
          <li key={g.id}>
            <Link className="btn-link" to={`/policies/${g.id}`}>
              {g.name}
            </Link>{' '}
            <Badge tone={g.mode === 'deny' ? 'good' : g.mode ? 'warn' : 'neutral'}>
              {g.mode ?? 'not assigned'}
            </Badge>
            {g.nonCompliant.length > 0 && (
              <span className="block text-bad">Non-compliant: {g.nonCompliant.join(', ')}</span>
            )}
            {g.mappedThrough && (
              <span className="block text-muted">
                Mapped through &ldquo;{g.mappedThrough}&rdquo;.
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );

export function ControlDialog({
  framework,
  controlId,
  onClose,
}: {
  framework: Framework;
  controlId: string;
  onClose: () => void;
}) {
  const { data, error } = useQuery({
    queryKey: ['framework-control', framework.id, controlId],
    queryFn: () => client.frameworks.control(framework.id, controlId),
  });
  return (
    <Dialog title={`${framework.name} ${controlId}`} onClose={onClose}>
      {!data ? (
        <Loading error={error} />
      ) : (
        <>
          <div>
            <p className="text-base font-semibold">{data.title}</p>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-muted">
              {data.group}
              <Badge tone={COVERAGE[data.coverage].tone}>{COVERAGE[data.coverage].label}</Badge>
            </p>
          </div>
          {data.coverage === 'none' && (
            <p>No Azure policy is mapped. Cover this control another way.</p>
          )}
          <Guardrails items={data.guardrails} />
          <Policies title="Azure policies" items={data.policies.filter((p) => !p.manual)} />
          <Policies title="Manual attestations" items={data.policies.filter((p) => p.manual)} />
        </>
      )}
    </Dialog>
  );
}
