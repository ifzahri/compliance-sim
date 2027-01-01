import { useState } from 'react';
import type { Mode } from '@sandbox/policy-engine';
import { client } from '../../gateway/client';
import { useAction } from '../../gateway/hooks';
import type { Guardrail, Iam } from '../../gateway/interfaces';
import { allScopes, scopeName } from '../../shared/scopes';
import { notify } from '../../shared/toast';
import { Dialog, DialogActions, ErrorNote, Label } from '../../shared/ui';

export function AssignDialog({
  guardrails,
  iam,
  onClose,
  onAssigned,
}: {
  guardrails: Guardrail[];
  iam: Iam;
  onClose: () => void;
  onAssigned?: () => void;
}) {
  const scopes = allScopes(iam).filter((s) => !/\/resourceGroups\/.+\/providers\//.test(s));
  const [scope, setScope] = useState(
    `/subscriptions/${iam.subscriptions.find((s) => s.name === 'sub-prod')!.id}`,
  );
  const [mode, setMode] = useState<Mode>('audit');
  const canDeny = guardrails.every((g) => g.canDeny);
  const assign = useAction(
    async () => {
      for (const g of guardrails) await client.policy.assign({ guardrailId: g.id, scope, mode });
    },
    () => {
      const what = guardrails.length === 1 ? 'the guardrail' : `${guardrails.length} guardrails`;
      notify(`Assigned ${what} as ${mode} at ${scopeName(iam, scope)}.`);
      onAssigned?.();
      onClose();
    },
  );
  const fixed = guardrails.some(
    (g) => g.canDeny && !g.definition.policyRule.then.effect.startsWith('['),
  );
  return (
    <Dialog title="Assign guardrail" onClose={onClose}>
      <ul className="font-medium">
        {guardrails.map((g) => (
          <li key={g.id}>{g.definition.displayName}</li>
        ))}
      </ul>
      <Label text="Scope">
        <select className="field" value={scope} onChange={(e) => setScope(e.target.value)}>
          {scopes.map((s) => (
            <option key={s} value={s}>
              {scopeName(iam, s)}
            </option>
          ))}
        </select>
      </Label>
      <Label text="Mode">
        <select className="field" value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
          <option value="audit">Audit: report only</option>
          {canDeny && <option value="deny">Deny: block deployments</option>}
        </select>
      </Label>
      {fixed && (
        <p className="text-muted">
          An effect here is fixed to deny, so audit uses <code>enforcementMode: DoNotEnforce</code>:
          it reports and blocks nothing.
        </p>
      )}
      <ErrorNote error={assign.error} />
      <DialogActions>
        <button className="btn-primary" disabled={assign.isPending} onClick={() => assign.mutate()}>
          Assign
        </button>
      </DialogActions>
    </Dialog>
  );
}
