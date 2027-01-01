import { useState } from 'react';
import { client } from '../../gateway/client';
import { useAction } from '../../gateway/hooks';
import type { Iam, Policy } from '../../gateway/interfaces';
import { allScopes, scopeName } from '../../shared/scopes';
import { notify } from '../../shared/toast';
import { Dialog, DialogActions, ErrorNote, Label, Note } from '../../shared/ui';

export function ExemptDialog({
  assignmentId,
  data,
  iam,
  onClose,
}: {
  assignmentId: string;
  data: Policy;
  iam: Iam;
  onClose: () => void;
}) {
  const scopes = allScopes(iam, [...data.resources, ...data.deployments.map((d) => d.resource)]);
  // No default scope: the first one in the list is the whole company.
  const [form, setForm] = useState({ scope: '', reason: '', days: '30' });
  const days = Number(form.days);
  const valid =
    form.scope &&
    form.reason.trim().length >= 10 &&
    Number.isInteger(days) &&
    days >= 1 &&
    days <= 365;
  const save = useAction(
    () => client.policy.exempt({ assignmentId, ...form, days }),
    () => {
      notify(`Exemption added for ${scopeName(iam, form.scope)}.`);
      onClose();
    },
  );
  const broad = form.scope && !form.scope.includes('/resourceGroups/');
  return (
    <Dialog title="Add exemption" onClose={onClose} dirty={Boolean(form.scope || form.reason)}>
      <Label text="Scope">
        <select
          className="field"
          value={form.scope}
          onChange={(e) => setForm({ ...form, scope: e.target.value })}
        >
          <option value="" disabled>
            Choose a scope
          </option>
          {scopes.map((s) => (
            <option key={s} value={s}>
              {scopeName(iam, s)}
            </option>
          ))}
        </select>
      </Label>
      {broad && (
        <Note tone="warn">
          This exempts everything under it. Choose the narrowest scope you can.
        </Note>
      )}
      <Label text="Reason">
        <textarea
          className="field"
          rows={2}
          maxLength={500}
          placeholder="At least 10 characters"
          value={form.reason}
          onChange={(e) => setForm({ ...form, reason: e.target.value })}
        />
      </Label>
      <Label text="Expires after (days, 1 to 365)">
        <input
          className="field"
          type="number"
          min={1}
          max={365}
          value={form.days}
          onChange={(e) => setForm({ ...form, days: e.target.value })}
        />
      </Label>
      <ErrorNote error={save.error} />
      <DialogActions>
        <button
          className="btn-primary"
          disabled={!valid || save.isPending}
          onClick={() => save.mutate()}
        >
          Add exemption
        </button>
      </DialogActions>
    </Dialog>
  );
}
