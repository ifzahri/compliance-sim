import { useState } from 'react';
import type { Mode } from '@sandbox/policy-engine';
import { client } from '../../gateway/client';
import { useAction } from '../../gateway/hooks';
import type { Iam, Policy } from '../../gateway/interfaces';
import { scopeName } from '../../shared/scopes';
import { notify } from '../../shared/toast';
import { Badge, Card } from '../../shared/ui';
import { ExemptDialog } from './ExemptDialog';

export function AssignmentsTab({ data, iam }: { data: Policy; iam: Iam }) {
  const [exempting, setExempting] = useState<string>();
  const failed = (error: Error) => notify(error.message, { bad: true });
  const change = useAction(
    ({ id, mode }: { id: string; mode: Mode }) => client.policy.changeMode(id, mode),
    (_, { mode }) => notify(`Moved to ${mode}.`),
    failed,
  );
  const remove = useAction(client.policy.unassign, () => notify('Assignment removed.'), failed);
  const removeExemption = useAction(
    client.policy.removeExemption,
    () => notify('Exemption removed.'),
    failed,
  );
  const title = (id: string) => data.guardrails.find((g) => g.id === id)!;
  return (
    <>
      <Card title="Policy assignments" pad={false}>
        <table className="data-table stack md:min-w-4xl">
          <thead>
            <tr>
              <th>Guardrail</th>
              <th>Scope</th>
              <th>Mode</th>
              <th>Affected resources</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.assignments.map((a) => {
              const g = title(a.guardrailId);
              const hits = data.resources.filter((r) =>
                r.verdicts.some((v) => v.assignmentId === a.id && v.state === 'NonCompliant'),
              );
              const next = a.mode === 'audit' ? 'deny' : 'audit';
              return (
                <tr key={a.id}>
                  <td className="font-medium">{g.definition.displayName}</td>
                  <td data-label="Scope">{scopeName(iam, a.scope)}</td>
                  <td data-label="Mode">
                    <Badge tone={a.mode === 'deny' ? 'good' : 'warn'}>{a.mode}</Badge>
                  </td>
                  <td data-label="Affected resources">
                    {hits.map((r) => r.name).join(', ') || 'None'}
                  </td>
                  <td className="space-x-3 text-right whitespace-nowrap">
                    {(next === 'audit' || g.canDeny) && (
                      <button
                        className="btn-link"
                        aria-label={`Move to ${next}: ${g.definition.displayName}`}
                        disabled={change.isPending}
                        onClick={() => change.mutate({ id: a.id, mode: next })}
                      >
                        Move to {next}
                      </button>
                    )}
                    <button
                      className="btn-link"
                      aria-label={`Add exemption for ${g.definition.displayName}`}
                      onClick={() => setExempting(a.id)}
                    >
                      Add exemption
                    </button>
                    <button
                      className="btn-link-danger"
                      aria-label={`Remove ${g.definition.displayName}`}
                      disabled={remove.isPending}
                      onClick={() => {
                        const lost = data.exemptions.filter((e) => e.assignmentId === a.id).length;
                        const extra = lost
                          ? ` Its ${lost} exemption${lost === 1 ? '' : 's'} will be deleted too.`
                          : '';
                        if (window.confirm(`Remove "${g.definition.displayName}"?${extra}`))
                          remove.mutate(a.id);
                      }}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              );
            })}
            {data.assignments.length === 0 && (
              <tr>
                <td colSpan={5} className="text-muted">
                  No assignments.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
      <Card title="Exemptions" pad={false}>
        <table className="data-table stack md:min-w-4xl">
          <thead>
            <tr>
              <th>Scope</th>
              <th>Guardrail</th>
              <th>Reason</th>
              <th>Expires</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.exemptions.map((e) => (
              <tr key={e.id}>
                <td data-label="Scope">{scopeName(iam, e.scope)}</td>
                <td data-label="Guardrail">
                  {
                    title(data.assignments.find((a) => a.id === e.assignmentId)!.guardrailId)
                      .definition.displayName
                  }
                </td>
                <td data-label="Reason">{e.reason}</td>
                <td data-label="Expires">{new Date(e.expiresOn).toLocaleDateString()}</td>
                <td className="text-right">
                  <button
                    className="btn-link-danger"
                    aria-label={`Remove exemption for ${scopeName(iam, e.scope)}`}
                    onClick={() =>
                      window.confirm(`Remove the exemption for ${scopeName(iam, e.scope)}?`) &&
                      removeExemption.mutate(e.id)
                    }
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
            {data.exemptions.length === 0 && (
              <tr>
                <td colSpan={5} className="text-muted">
                  No exemptions.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
      {exempting && (
        <ExemptDialog
          assignmentId={exempting}
          data={data}
          iam={iam}
          onClose={() => setExempting(undefined)}
        />
      )}
    </>
  );
}
