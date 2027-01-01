import { useState } from 'react';
import type { Assignment } from '@sandbox/iam-engine';
import { client } from '../../gateway/client';
import { useAction, useControls } from '../../gateway/hooks';
import type { Finding, Iam } from '../../gateway/interfaces';
import { principalName, scopeName } from '../../shared/scopes';
import { notify } from '../../shared/toast';
import { Dialog, DialogActions, ErrorNote, Label, words } from '../../shared/ui';
import { CATEGORIES } from './constants';

export function RecordFindingDialog({
  data,
  id,
  onClose,
}: {
  data: Iam;
  id: string;
  onClose: () => void;
}) {
  const a = [...data.assignments, ...data.removed].find((x) => x.id === id) as Assignment;
  const existing = data.findings.find((f) => f.assignmentId === id);
  // Nothing is chosen for the visitor: the choices are the answer being scored.
  const [form, setForm] = useState<Finding>(
    existing ?? { assignmentId: id, category: '', severity: '' },
  );
  const [control, setControl] = useState<string>();
  const controls = useControls();
  const done = (text: string) => () => {
    notify(text);
    onClose();
  };
  const save = useAction(() => client.access.saveFinding(form), done(`Finding saved for ${id}.`));
  const remove = useAction(
    () => client.access.deleteFinding(id),
    done(`Finding deleted for ${id}.`),
  );
  const picked = controls.data?.find((c) => c.id === form.scfId);
  const typed = control ?? (picked ? `${picked.id} ${picked.name}` : (form.scfId ?? ''));
  const dirty =
    JSON.stringify(form) !==
    JSON.stringify(
      existing ?? { ...form, category: '', severity: '', scfId: undefined, note: undefined },
    );
  return (
    <Dialog title={`Finding for ${id}`} onClose={onClose} dirty={dirty}>
      <p>
        <strong>{principalName(data, a.principalId)}</strong> has <strong>{a.role}</strong> on{' '}
        {scopeName(data, a.scope)}.
      </p>
      <Label text="Problem">
        <select
          className="field"
          value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
        >
          <option value="" disabled>
            Choose the problem
          </option>
          {CATEGORIES.map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Label>
      <Label text="Severity">
        <select
          className="field"
          value={form.severity}
          onChange={(e) => setForm({ ...form, severity: e.target.value })}
        >
          <option value="" disabled>
            Choose a severity
          </option>
          {['low', 'medium', 'high', 'critical'].map((s) => (
            <option key={s} value={s}>
              {words(s)}
            </option>
          ))}
        </select>
      </Label>
      {!!controls.data?.length && (
        <>
          <Label text="SCF control">
            <input
              className="field"
              list="scf-controls"
              placeholder="Type to search, for example least privilege"
              value={typed}
              onChange={(e) => {
                const value = e.target.value;
                const match = controls.data.find(
                  (c) => value === `${c.id} ${c.name}` || value.toUpperCase() === c.id,
                );
                setControl(value);
                setForm({ ...form, scfId: match?.id });
              }}
            />
          </Label>
          <datalist id="scf-controls">
            {controls.data.map((c) => (
              <option key={c.id} value={`${c.id} ${c.name}`} />
            ))}
          </datalist>
          <p className="text-muted">
            {picked?.description ??
              'A Secure Controls Framework (SCF) control. It counts towards the score.'}
          </p>
        </>
      )}
      <ErrorNote error={controls.error} />
      <Label text="Note (optional)">
        <textarea
          className="field"
          rows={2}
          maxLength={1000}
          value={form.note ?? ''}
          onChange={(e) => setForm({ ...form, note: e.target.value || undefined })}
        />
      </Label>
      <ErrorNote error={save.error ?? remove.error} />
      <DialogActions>
        {existing && (
          <button
            className="btn"
            disabled={remove.isPending}
            onClick={() => window.confirm(`Delete the finding for ${id}?`) && remove.mutate()}
          >
            Delete finding
          </button>
        )}
        <button
          className="btn-primary"
          disabled={!form.category || !form.severity || save.isPending}
          onClick={() => save.mutate()}
        >
          Save finding
        </button>
      </DialogActions>
    </Dialog>
  );
}
