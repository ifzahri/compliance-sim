import { useEffect, useRef, useState } from 'react';
import Editor, { loader } from '@monaco-editor/react';
import { ArrowLeft, Play, Plus, RotateCcw } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
// Only the editor core and JSON support. The full package adds about 9 MB of other languages.
import * as monaco from 'monaco-editor/editor/editor.api.js';
import 'monaco-editor/language/json/monaco.contribution.js';
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker';
import JsonWorker from 'monaco-editor/language/json/json.worker.js?worker';
import { Link, useParams } from 'react-router-dom';
import { client } from '../../gateway/client';
import { useIam, usePolicy } from '../../gateway/hooks';
import type { Guardrail } from '../../gateway/interfaces';
import { Badge, Card, ErrorNote, Loading, Page, Tag } from '../../shared/ui';
import { AssignDialog } from './AssignDialog';

// Bundled rather than loaded from a CDN, so the portal works offline.
self.MonacoEnvironment = {
  getWorker: (_, label) => (label === 'json' ? new JsonWorker() : new EditorWorker()),
};
loader.config({ monaco });

export default function PolicyEditor() {
  const { id } = useParams();
  const { data, error } = usePolicy();
  if (!data) return <Loading error={error} />;
  const guardrail = data.guardrails.find((g) => g.id === id);
  return guardrail ? (
    <Workbench key={id} guardrail={guardrail} />
  ) : (
    <Page title="Guardrail not found">
      <Link className="btn-primary" to="/policies">
        Back to guardrails
      </Link>
    </Page>
  );
}

function Workbench({ guardrail: g }: { guardrail: Guardrail }) {
  const original = JSON.stringify(g.definition.policyRule, null, 2);
  // A draft survives leaving the page, for as long as the tab is open.
  const draft = `rule-draft-${g.id}`;
  const [text, setText] = useState(() => sessionStorage.getItem(draft) ?? original);
  const { data: iam } = useIam();
  const [assigning, setAssigning] = useState(false);
  const results = useRef<HTMLDivElement>(null);
  const test = useMutation({
    mutationFn: async () => {
      let policyRule: unknown;
      try {
        policyRule = JSON.parse(text);
      } catch (e) {
        throw new Error(`The rule is not valid JSON: ${(e as Error).message}`, { cause: e });
      }
      return client.policy.test(g.id, policyRule);
    },
  });
  const change = (next: string) => {
    setText(next);
    if (next === original) sessionStorage.removeItem(draft);
    else sessionStorage.setItem(draft, next);
    // Results of the old rule would be read as results of the new one.
    test.reset();
  };
  useEffect(() => {
    if (test.data || test.error) results.current?.scrollIntoView({ block: 'nearest' });
  }, [test.data, test.error]);
  return (
    <Page
      title={g.definition.displayName}
      intro={g.definition.description}
      parent={{ to: '/policies', label: 'Policy guardrails' }}
      actions={
        <>
          <Link className="btn" to="/policies">
            <ArrowLeft className="size-4" aria-hidden />
            Back to guardrails
          </Link>
          <button className="btn" disabled={text === original} onClick={() => change(original)}>
            <RotateCcw className="size-4" aria-hidden />
            Restore original
          </button>
          <button className="btn-primary" disabled={test.isPending} onClick={() => test.mutate()}>
            <Play className="size-4" aria-hidden />
            Run tests
          </button>
          <button className="btn" onClick={() => setAssigning(true)}>
            <Plus className="size-4" aria-hidden />
            Assign guardrail
          </button>
        </>
      }
    >
      <div className="flex flex-wrap gap-2">
        <Tag>{g.source}</Tag>
        <Tag>Version {g.definition.version}</Tag>
        <span title="Which resource types Azure evaluates: All, or only those with tags and location (Indexed)">
          <Tag>Mode: {g.definition.mode}</Tag>
        </span>
        {Object.entries(g.controls).map(([k, v]) => (
          <Tag key={k}>
            {k === 'MCSB' ? 'Microsoft cloud security benchmark' : k}: {v.slice(0, 4).join(', ')}
            {v.length > 4 ? ` +${v.length - 4}` : ''}
          </Tag>
        ))}
      </div>
      {g.controlsFrom && <p className="text-muted">Controls mapped through "{g.controlsFrom}".</p>}
      <div className="grid items-start gap-6 xl:grid-cols-[3fr_2fr]">
        <Card
          title="Policy rule"
          aside={<span className="text-muted">Draft kept until you close the tab</span>}
          pad={false}
        >
          <Editor
            height="32rem"
            language="json"
            value={text}
            onChange={(v) => change(v ?? '')}
            options={{
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              fontSize: 13,
              ariaLabel: 'Policy rule JSON',
              // The theme's rainbow brackets are too faint to read.
              bracketPairColorization: { enabled: false },
            }}
          />
          <p className="border-t border-line px-4 py-2 text-xs text-subtlest">
            Press Ctrl+M to let Tab leave the editor.
          </p>
        </Card>
        <div ref={results}>
          <Card title="Test results">
            <ErrorNote error={test.error} />
            {!test.data && !test.error && (
              <p className="text-muted">Run the tests against safe and unsafe samples.</p>
            )}
            <ul className="space-y-3">
              {test.data?.map((r, i) => (
                <li key={i}>
                  <Badge tone={r.ok ? 'good' : 'bad'}>{r.ok ? 'Pass' : 'Fail'}</Badge>{' '}
                  {r.expected === 'good' ? 'Safe' : 'Unsafe'} sample{' '}
                  {r.error
                    ? `could not be evaluated: ${r.error}`
                    : r.matched
                      ? 'was flagged'
                      : 'was not flagged'}
                  <details className="mt-1">
                    <summary className="btn-link w-fit">Show resource</summary>
                    <pre className="code-block mt-1 max-h-60">
                      {JSON.stringify(r.resource.properties, null, 2)}
                    </pre>
                  </details>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
      {assigning && iam && (
        <AssignDialog guardrails={[g]} iam={iam} onClose={() => setAssigning(false)} />
      )}
    </Page>
  );
}
