import type { Iam } from '../../gateway/interfaces';
import { principalName } from '../../shared/scopes';
import { Badge, Card, words } from '../../shared/ui';
import { SEVERITY } from '../../shared/constants';

export function ChangesTab({ data, onRecord }: { data: Iam; onRecord: (id: string) => void }) {
  const all = [...data.assignments, ...data.removed];
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Card title="Findings">
        {data.findings.length === 0 && <p className="text-muted">No findings yet.</p>}
        <ul className="space-y-3">
          {data.findings.map((f) => {
            const a = all.find((x) => x.id === f.assignmentId)!;
            return (
              <li key={f.assignmentId} className="flex justify-between gap-3">
                <div>
                  <Badge tone={SEVERITY[f.severity]}>{words(f.severity)}</Badge>{' '}
                  <strong>{principalName(data, a.principalId)}</strong>, {a.role}
                  <span className="block text-muted">
                    {words(f.category)}
                    {f.scfId && `, ${f.scfId}`}
                  </span>
                </div>
                <button
                  className="btn-link"
                  aria-label={`Edit finding for ${f.assignmentId}`}
                  onClick={() => onRecord(f.assignmentId)}
                >
                  Edit
                </button>
              </li>
            );
          })}
        </ul>
      </Card>
      <Card title="Change log">
        {data.log.length === 0 && <p className="text-muted">No changes yet.</p>}
        <ul className="space-y-2">
          {[...data.log].reverse().map((e, i) => (
            <li key={i}>
              <span className="text-muted tabular-nums">{new Date(e.at).toLocaleString()}</span>{' '}
              {e.text}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
