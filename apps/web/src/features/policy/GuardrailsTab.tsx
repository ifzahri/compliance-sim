import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Guardrail, Iam, Policy } from '../../gateway/interfaces';
import { scopeName } from '../../shared/scopes';
import { Badge, Card } from '../../shared/ui';
import { AREAS } from './constants';
import { AssignDialog } from './AssignDialog';
import { ScfLinks } from './ScfLinks';
import { AREA_ICONS } from '../../shared/constants';

export function GuardrailsTab({ data, iam }: { data: Policy; iam: Iam }) {
  const [assigning, setAssigning] = useState<Guardrail[]>();
  const [selected, setSelected] = useState<string[]>([]);
  const chosen = data.guardrails.filter((g) => selected.includes(g.id));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[65ch] text-muted">
          SCF (Secure Controls Framework) links are unreviewed candidates. Select one to see why.
        </p>
        <button className="btn" disabled={!chosen.length} onClick={() => setAssigning(chosen)}>
          Assign selected ({chosen.length})
        </button>
      </div>
      {Object.entries(AREAS).map(([area, name]) => {
        const rows = data.guardrails.filter((g) => g.area === area);
        const assigned = rows.filter((g) => data.assignments.some((a) => a.guardrailId === g.id));
        return (
          <Card
            key={area}
            title={name}
            icon={AREA_ICONS[area]}
            aside={
              <span className="text-muted">
                {assigned.length} of {rows.length} assigned
              </span>
            }
            pad={false}
          >
            <table className="data-table stack table-fixed md:min-w-5xl">
              <thead>
                <tr>
                  <th className="w-12">
                    <span className="sr-only">Select</span>
                  </th>
                  <th className="w-[32%]">Guardrail</th>
                  <th className="w-[14%]">Source</th>
                  <th className="w-[10%]">Can block</th>
                  <th>SCF candidates</th>
                  <th className="w-[11%]">Assigned</th>
                  <th className="w-[8%]">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((g) => {
                  const active = data.assignments.filter((a) => a.guardrailId === g.id);
                  return (
                    <tr key={g.id}>
                      <td>
                        <label className="inline-flex min-h-6 min-w-6 items-center max-md:min-h-11 max-md:gap-2">
                          <input
                            type="checkbox"
                            className="size-4"
                            aria-label={`Select ${g.definition.displayName}`}
                            checked={selected.includes(g.id)}
                            onChange={(e) =>
                              setSelected(
                                e.target.checked
                                  ? [...selected, g.id]
                                  : selected.filter((x) => x !== g.id),
                              )
                            }
                          />
                          <span className="text-muted md:hidden">Select</span>
                        </label>
                      </td>
                      <td>
                        <Link className="btn-link" to={`/policies/${g.id}`}>
                          {g.definition.displayName}
                        </Link>
                      </td>
                      <td data-label="Source">{g.source}</td>
                      <td data-label="Can block">{g.canDeny ? 'Yes' : 'Audit only'}</td>
                      <td data-label="SCF candidates">
                        <ScfLinks links={g.scf} />
                      </td>
                      <td data-label="Assigned">
                        {active.length
                          ? active.map((a) => (
                              <span key={a.id} className="mb-1 block">
                                <Badge tone={a.mode === 'deny' ? 'good' : 'warn'}>{a.mode}</Badge>
                                <span className="block text-xs text-subtlest">
                                  {scopeName(iam, a.scope)}
                                </span>
                              </span>
                            ))
                          : '–'}
                      </td>
                      <td className="text-right">
                        <button
                          className="btn btn-compact"
                          aria-label={`Assign ${g.definition.displayName}`}
                          onClick={() => setAssigning([g])}
                        >
                          Assign
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        );
      })}
      {assigning && (
        <AssignDialog
          guardrails={assigning}
          iam={iam}
          onClose={() => setAssigning(undefined)}
          onAssigned={() => setSelected([])}
        />
      )}
    </>
  );
}
