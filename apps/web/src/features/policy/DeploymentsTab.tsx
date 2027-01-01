import { useState } from 'react';
import { client } from '../../gateway/client';
import { useAction } from '../../gateway/hooks';
import type { DeploymentResult, Iam, Policy } from '../../gateway/interfaces';
import { scopeName } from '../../shared/scopes';
import { notify } from '../../shared/toast';
import { Badge, Card, Dialog, Note } from '../../shared/ui';

export function DeploymentsTab({
  data,
  iam,
  results,
  stale,
  onResults,
}: {
  data: Policy;
  iam: Iam;
  results: Record<string, DeploymentResult>;
  stale: boolean;
  onResults: (results: Record<string, DeploymentResult>) => void;
}) {
  const [viewing, setViewing] = useState<Policy['deployments'][number]>();
  const run = useAction(
    async (ids: string[]) =>
      Object.fromEntries(
        await Promise.all(ids.map(async (id) => [id, await client.policy.deploy(id)] as const)),
      ),
    onResults,
    (error) => notify(error.message, { bad: true }),
  );
  return (
    <Card
      title="Test deployments"
      pad={false}
      aside={
        <button
          className="btn"
          disabled={run.isPending}
          onClick={() => run.mutate(data.deployments.map((d) => d.id))}
        >
          Run all
        </button>
      }
    >
      {stale && (
        <div className="px-4 pb-3">
          <Note tone="warn">The guardrails changed since these results. Run again.</Note>
        </div>
      )}
      <table className="data-table stack md:min-w-4xl">
        <thead>
          <tr>
            <th>Deployment</th>
            <th>Target</th>
            <th>Result</th>
            <th>Policies triggered</th>
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {data.deployments.map((d) => {
            const r = results[d.id];
            return (
              <tr key={d.id}>
                <td className="font-medium">{d.title}</td>
                <td data-label="Target">{scopeName(iam, d.resource.id)}</td>
                <td data-label="Result">
                  {r ? (
                    <Badge>{r.allowed ? 'Allowed' : 'Blocked'}</Badge>
                  ) : (
                    <span className="text-muted">Not run</span>
                  )}
                </td>
                <td data-label="Policies triggered">
                  {r
                    ? r.verdicts
                        .filter((v) => v.state !== 'Compliant')
                        .map(
                          (v) =>
                            `${data.guardrails.find((g) => g.id === v.guardrailId)!.definition.displayName} (${v.state === 'Exempt' ? 'exempt' : v.blocks ? 'denied' : 'audited'})`,
                        )
                        .join(', ') || 'None'
                    : '–'}
                </td>
                <td className="space-x-3 text-right whitespace-nowrap">
                  <button
                    className="btn-link"
                    aria-label={`View ${d.title}`}
                    onClick={() => setViewing(d)}
                  >
                    View
                  </button>
                  <button
                    className="btn-link"
                    aria-label={`Run ${d.title}`}
                    disabled={run.isPending}
                    onClick={() => run.mutate([d.id])}
                  >
                    Run
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {viewing && (
        <Dialog title={viewing.title} onClose={() => setViewing(undefined)}>
          <pre className="code-block max-h-96">{JSON.stringify(viewing.resource, null, 2)}</pre>
        </Dialog>
      )}
    </Card>
  );
}
