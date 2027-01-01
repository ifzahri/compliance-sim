import { useState } from 'react';
import { Send } from 'lucide-react';
import { client } from '../../gateway/client';
import { useAction, useIam, usePolicy } from '../../gateway/hooks';
import type { DeploymentResult, Score } from '../../gateway/interfaces';
import { TicketPanel } from '../../shared/TicketPanel';
import { ErrorNote, Loading, Page, ScoreCard, Tabs } from '../../shared/ui';
import { useParam } from '../../shared/useParam';
import { AssignmentsTab } from './AssignmentsTab';
import { DeploymentsTab } from './DeploymentsTab';
import { GuardrailsTab } from './GuardrailsTab';
import { LibraryTab } from './LibraryTab';

export function PoliciesPage() {
  const { data, error } = usePolicy();
  const { data: iam } = useIam();
  const [tab, setTab] = useParam<'guardrails' | 'assignments' | 'deployments' | 'library'>(
    'tab',
    'guardrails',
  );
  // Both keep the data they were worked out from, so a later change marks them out of date.
  const [result, setResult] = useState<{ score: Score; of: unknown }>();
  const [tests, setTests] = useState<{
    results: Record<string, DeploymentResult>;
    of: unknown;
  }>({ results: {}, of: undefined });
  const submit = useAction(client.policy.score, (score) => setResult({ score, of: data }));
  if (!data || !iam) return <Loading error={error} />;
  return (
    <Page
      title="Policy guardrails"
      refresh
      actions={
        <button className="btn-primary" disabled={submit.isPending} onClick={() => submit.mutate()}>
          <Send className="size-4" aria-hidden />
          Submit for scoring
        </button>
      }
    >
      <ErrorNote error={submit.error} />
      <TicketPanel ticket="policy" />
      {result && <ScoreCard score={result.score} stale={result.of !== data} />}
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          ['guardrails', `Guardrails (${data.guardrails.length})`],
          ['assignments', `Assignments (${data.assignments.length})`],
          ['deployments', 'Test deployments'],
          ['library', 'Microsoft library'],
        ]}
      >
        {tab === 'guardrails' && <GuardrailsTab data={data} iam={iam} />}
        {tab === 'assignments' && <AssignmentsTab data={data} iam={iam} />}
        {tab === 'deployments' && (
          <DeploymentsTab
            data={data}
            iam={iam}
            results={tests.results}
            stale={tests.of !== undefined && tests.of !== data}
            onResults={(next) =>
              setTests((t) => ({ results: { ...t.results, ...next }, of: data }))
            }
          />
        )}
        {tab === 'library' && <LibraryTab />}
      </Tabs>
    </Page>
  );
}
