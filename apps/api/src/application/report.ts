import { scopeName } from '@sandbox/iam-engine';
import { assess } from '@sandbox/policy-engine';
import { findGuardrail } from '../domain/catalog';
import { rollout } from '../domain/policy-rollout';
import { scoreAccess, scorePolicy } from '../domain/scoring';
import type { Catalog, Sandbox, Score } from '../domain/interfaces';

/** Player text ends up in a shared document, so Markdown and HTML in it must stay inert. */
export const cell = (value: unknown) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replace(/[\\`|[\]*!]/g, '\\$&')
    .replace(/[\r\n\u2028\u2029]+/g, ' ');

const table = (head: string[], rows: unknown[][]) =>
  rows.length
    ? [head, head.map(() => '---'), ...rows].map((r) => `| ${r.map(cell).join(' | ')} |`).join('\n')
    : '_None._';
const checks = (s: Score) =>
  s.sections
    .map(
      // Naming the checks that have not passed would give the solution away.
      (x) => {
        const passed = x.checks.filter((c) => c.ok).map((c) => `- PASS: ${c.label}`);
        const open = x.checks.length - passed.length;
        const lines = [...passed, ...(open ? [`- ${open} not passed yet`] : [])];
        return `### ${x.name} score: ${x.points}/${x.max}\n\n${lines.join('\n') || '_Nothing recorded._'}`;
      },
    )
    .join('\n\n');

export function renderReport(sandbox: Sandbox, catalog: Catalog, now: Date): string {
  const { scf, sources } = catalog;
  const { environment: env, findings, removed, log } = sandbox.iam;
  const who = (id: string) =>
    env.principals.find((p) => p.id === id)?.name ?? `Deleted principal (${id})`;
  const all = new Map([...removed, ...env.assignments].map((a) => [a.id, a]));
  const current = rollout(sandbox, catalog, now);
  const where = (scope: string) => scopeName(env, scope);
  const when = (iso: string) => `${iso.slice(0, 16).replace('T', ' ')} UTC`;
  const guardrail = (id: string) => findGuardrail(catalog, id)!.definition.displayName;
  const assigned = (id: string) =>
    guardrail(sandbox.policy.assignments.find((a) => a.id === id)!.guardrailId);
  const verdicts = sandbox.policy.resources.flatMap((r) =>
    assess(current, r).map((v) => ({ r, v })),
  );
  const [iam, policy] = [scoreAccess(sandbox, catalog), scorePolicy(sandbox, catalog, now)];

  return `# Security evidence report: Nusantara Pay

Generated ${when(now.toISOString())}. This is a simulation: the company, people and resources are fictional.

## Access review: ${iam.total}/100, ${iam.passed ? 'passed' : 'not passed'}

### Recorded findings

${table(
  ['Assignment', 'Principal', 'Role', 'Scope', 'Problem', 'Severity', 'SCF', 'Note', 'Status'],
  findings.map((f) => {
    const a = all.get(f.assignmentId);
    const open = env.assignments.some((x) => x.id === f.assignmentId);
    return [
      f.assignmentId,
      a && who(a.principalId),
      a?.role,
      a && where(a.scope),
      f.category,
      f.severity,
      f.scfId,
      f.note,
      open ? 'Open' : 'Removed',
    ];
  }),
)}

### Changes

${table(
  ['Time', 'Change'],
  log.map((e) => [when(e.at), e.text]),
)}

${checks(iam)}

## Policy guardrails: ${policy.total}/100, ${policy.passed ? 'passed' : 'not passed'}

### Assignments

${table(
  ['Guardrail', 'Source', 'Scope', 'Mode', 'Rollout', 'Candidate SCF controls'],
  sandbox.policy.assignments.map((a) => {
    const g = findGuardrail(catalog, a.guardrailId)!;
    return [
      g.definition.displayName,
      g.source,
      where(a.scope),
      a.mode,
      a.history.join(' → '),
      g.scf
        .slice(0, 5)
        .map((l) => l.scfId)
        .join(', ') || 'No published mapping',
    ];
  }),
)}

### Exemptions

${table(
  ['Guardrail', 'Scope', 'Reason', 'Expires'],
  sandbox.policy.exemptions.map((e) => [
    assigned(e.assignmentId),
    where(e.scope),
    e.reason,
    when(e.expiresOn),
  ]),
)}

### Non-compliant resources

${table(
  ['Resource', 'Guardrail'],
  verdicts
    .filter(({ v }) => v.state === 'NonCompliant')
    .map(({ r, v }) => [r.name, guardrail(v.guardrailId)]),
)}

### Changes

${table(
  ['Time', 'Change'],
  sandbox.policy.log.map((e) => [when(e.at), e.text]),
)}

${checks(policy)}

## Sources and limits

- Roles, policies and NIST controls: ${Object.entries(sources)
    .map(([name, s]) => `${name} at \`${s.commit.slice(0, 7)}\``)
    .join(', ')}.
- Policy results come from this project's local evaluator, not from Azure.
- ${scf ? `SCF ${scf.version}. ${scf.attribution} Policy links are calculated by joining Microsoft's and SCF's published NIST 800-53 and PCI DSS mappings. They are candidates that need review.` : 'SCF was not downloaded, so control references are missing.'}
`;
}
