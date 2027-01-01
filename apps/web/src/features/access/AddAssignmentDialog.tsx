import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { client } from '../../gateway/client';
import { useAction } from '../../gateway/hooks';
import type { Iam } from '../../gateway/interfaces';
import { notify } from '../../shared/toast';
import { Dialog, DialogActions, ErrorNote, Label } from '../../shared/ui';
import { ScopeSelect } from './ScopeSelect';

export function AddAssignmentDialog({ data, onClose }: { data: Iam; onClose: () => void }) {
  const roles = useQuery({ queryKey: ['roles'], queryFn: client.access.roles });
  const [form, setForm] = useState({
    principalId: data.principals[0]!.id,
    role: '',
    scope: `/subscriptions/${data.subscriptions[0]!.id}`,
  });
  const role = roles.data?.find((r) => r.name.toLowerCase() === form.role.trim().toLowerCase());
  const add = useAction(
    () => client.access.assign({ ...form, role: role!.name }),
    () => {
      notify(`Added ${role!.name}.`);
      onClose();
    },
  );
  return (
    <Dialog title="Add role assignment" onClose={onClose} dirty={form.role !== ''}>
      <Label text="Identity">
        <select
          className="field"
          value={form.principalId}
          onChange={(e) => setForm({ ...form, principalId: e.target.value })}
        >
          {data.principals.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Label>
      <Label text="Role">
        <input
          className="field"
          list="roles"
          placeholder="Search roles"
          value={form.role}
          onChange={(e) => setForm({ ...form, role: e.target.value })}
        />
      </Label>
      <datalist id="roles">
        {roles.data?.map((r) => (
          <option key={r.name} value={r.name} />
        ))}
      </datalist>
      {role && <p className="text-muted">{role.description}</p>}
      {!role && form.role && roles.data && (
        <p className="text-bad">No built-in role has this name. Pick one from the list.</p>
      )}
      <ErrorNote error={roles.error} />
      <Label text="Scope">
        <ScopeSelect
          data={data}
          value={form.scope}
          onChange={(scope) => setForm({ ...form, scope })}
        />
      </Label>
      <ErrorNote error={add.error} />
      <DialogActions>
        <button
          className="btn-primary"
          disabled={!role || add.isPending}
          onClick={() => add.mutate()}
        >
          Add assignment
        </button>
      </DialogActions>
    </Dialog>
  );
}
