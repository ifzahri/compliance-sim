import { useState } from 'react';
import { Plus, Send } from 'lucide-react';

import { client } from '../../gateway/client';
import { useAction, useIam } from '../../gateway/hooks';
import type { Score } from '../../gateway/interfaces';
import { TicketPanel } from '../../shared/TicketPanel';
import { ErrorNote, Loading, Page, ScoreCard, Tabs } from '../../shared/ui';
import { useParam } from '../../shared/useParam';
import { AddAssignmentDialog } from './AddAssignmentDialog';
import { AssignmentsTab } from './AssignmentsTab';
import { ChangesTab } from './ChangesTab';
import { CheckActionTab } from './CheckActionTab';
import { EffectiveAccessTab } from './EffectiveAccessTab';
import { RecordFindingDialog } from './RecordFindingDialog';

export function AccessPage() {
  const { data, error } = useIam();
  const [tab, setTab] = useParam<'assignments' | 'people' | 'check' | 'changes'>(
    'tab',
    'assignments',
  );
  // The data a score was given for, so a later change marks it out of date.
  const [result, setResult] = useState<{ score: Score; of: unknown }>();
  const [adding, setAdding] = useState(false);
  const [recording, setRecording] = useState<string>();
  const submit = useAction(client.access.score, (score) => setResult({ score, of: data }));
  if (!data) return <Loading error={error} />;
  return (
    <Page
      title="Access control"
      refresh

      actions={
        <>
          <button className="btn" onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden />
            Add role assignment
          </button>
          <button
            className="btn-primary"
            disabled={submit.isPending}
            onClick={() => submit.mutate()}
          >
            <Send className="size-4" aria-hidden />
            Submit for scoring
          </button>
        </>
      }
    >
      <ErrorNote error={submit.error} />
      <TicketPanel ticket="iam" />
      {result && <ScoreCard score={result.score} stale={result.of !== data} />}
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          ['assignments', `Role assignments (${data.assignments.length})`],
          ['people', 'Effective access'],
          ['check', 'Check an action'],
          ['changes', `Findings and changes (${data.findings.length})`],
        ]}
      >
        {tab === 'assignments' && <AssignmentsTab data={data} onRecord={setRecording} />}
        {tab === 'people' && <EffectiveAccessTab data={data} />}
        {tab === 'check' && <CheckActionTab data={data} />}
        {tab === 'changes' && <ChangesTab data={data} onRecord={setRecording} />}
      </Tabs>
      {adding && <AddAssignmentDialog data={data} onClose={() => setAdding(false)} />}
      {recording && (
        <RecordFindingDialog data={data} id={recording} onClose={() => setRecording(undefined)} />
      )}
    </Page>
  );
}
