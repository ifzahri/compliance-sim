import { mapToScf } from '@sandbox/controls';
import { can, canReach, covers, groupsOf, ROLE_WRITE } from '@sandbox/iam-engine';
import { findGuardrail } from './catalog';
import { tryDeployment } from './policy-rollout';
import type { Catalog, Sandbox, Check, Score } from './interfaces';

const share = (checks: Check[], max: number) =>
  checks.length ? Math.round((max * checks.filter((c) => c.ok).length) / checks.length) : max;

/** Category is worth half of each finding, severity and control a quarter each. */
function scoreFindings({ iam }: Sandbox, { access, scf }: Catalog) {
  const expected = new Map(access.solution.findings.map((f) => [f.assignmentId, f]));
  let earned = 0;
  const findings: Check[] = [];
  for (const finding of iam.findings) {
    const match = expected.get(finding.assignmentId);
    if (!match) {
      earned -= 0.5;
      findings.push({
        label: `${finding.assignmentId}: not a problem`,
        ok: false,
        detail: 'This access is justified.',
      });
      continue;
    }
    const category = match.categories.includes(finding.category);
    const severity = match.severity.includes(finding.severity);
    const control =
      scf === null ||
      mapToScf(scf, { 'NIST 800-53 R5': match.nist }).some((l) => l.scfId === finding.scfId);
    earned += (category ? 0.5 : 0) + (severity ? 0.25 : 0) + (control ? 0.25 : 0);
    const wrong = [
      !category && 'category',
      !severity && 'severity',
      !control && 'SCF control',
    ].filter(Boolean);
    findings.push({
      label: finding.assignmentId,
      ok: wrong.length === 0,
      detail: wrong.length ? `Reconsider the ${wrong.join(' and ')}.` : match.explanation,
    });
  }
  const missed = expected.size - iam.findings.filter((f) => expected.has(f.assignmentId)).length;
  if (missed)
    findings.push({ label: `${missed} problem${missed === 1 ? '' : 's'} not recorded`, ok: false });
  return { checks: findings, earned: Math.max(0, earned) / expected.size };
}

/** Planted problems are gone, and no new ones were introduced. */
function checkRisk({ iam }: Sandbox, { access, roleIndex }: Catalog): Check[] {
  const env = iam.environment;
  const { solution } = access;
  const risk: Check[] = solution.forbidden.map((f) => ({
    label: f.why,
    ok: !canReach(env, roleIndex, f),
  }));
  for (const id of solution.retired) {
    const name = env.principals.find((p) => p.id === id)?.name ?? 'Deleted principal';
    const ids = new Set([id, ...groupsOf(env, id)]);
    risk.push({
      label: `${name} has no role assignments`,
      ok: !env.assignments.some((a) => ids.has(a.principalId)),
    });
  }
  const scopes = [
    ...env.managementGroups.map((m) => m.id),
    ...env.subscriptions.map((s) => `/subscriptions/${s.id}`),
    ...env.resources.map((r) => r.id),
    ...env.assignments.map((a) => a.scope),
  ];
  const admins = env.principals.filter(
    (p) =>
      !solution.roleAdmins.includes(p.id) &&
      scopes.some((scope) =>
        canReach(env, roleIndex, {
          principalId: p.id,
          action: ROLE_WRITE,
          scope,
          plane: 'control',
        }),
      ),
  );
  risk.push({
    label: 'Only the emergency account can assign roles',
    ok: admins.length === 0,
    ...(admins.length ? { detail: `Also: ${admins.map((p) => p.name).join(', ')}` } : {}),
  });
  return risk;
}

export function scoreAccess(sandbox: Sandbox, catalog: Catalog): Score {
  const { roleIndex, access } = catalog;
  const findings = scoreFindings(sandbox, catalog);
  const risk = checkRisk(sandbox, catalog);
  const continuity: Check[] = access.solution.required.map((r) => ({
    label: r.why,
    ok: can(sandbox.iam.environment, roleIndex, r),
  }));
  const sections = [
    {
      name: 'Findings',
      max: 40,
      points: Math.round(40 * findings.earned),
      checks: findings.checks,
    },
    { name: 'Risk removed', max: 40, points: share(risk, 40), checks: risk },
    { name: 'Business still works', max: 20, points: share(continuity, 20), checks: continuity },
  ];
  const total = sections.reduce((n, s) => n + s.points, 0);
  return { total, passed: total >= 70 && [...risk, ...continuity].every((c) => c.ok), sections };
}

export function scorePolicy(sandbox: Sandbox, catalog: Catalog, now: Date): Score {
  const { assignments, exemptions } = sandbox.policy;
  const release = catalog.policy.deployments.find((d) => d.id === 'release-sftp')!;
  const results = catalog.policy.deployments.map((d) => ({
    d,
    allowed: tryDeployment(sandbox, catalog, d.id, now).allowed,
  }));
  const check = (expect: 'allow' | 'block') =>
    results
      .filter(({ d }) => d.expect === expect)
      .map(({ d, allowed }): Check => ({
        label: `${d.title}: ${expect === 'block' ? 'blocked' : 'allowed'}`,
        ok: allowed === (expect === 'allow'),
      }));

  const areas = new Set(assignments.map((a) => findGuardrail(catalog, a.guardrailId)?.area));
  const rolledOut = assignments.filter((a) => a.id !== 'pa-legacy');
  const rushed = rolledOut.filter(
    (a) => a.mode === 'deny' && !a.history.slice(0, -1).includes('audit'),
  );
  const limit = now.getTime() + 31 * 86_400_000;
  const process: Check[] = [
    ...['storage', 'keyvault', 'network', 'compute', 'sql', 'aks'].map((area) => ({
      label: `A guardrail is assigned for ${area}`,
      ok: areas.has(area),
    })),
    {
      label: 'Every new deny policy was audited first',
      ok: rolledOut.some((a) => a.mode === 'deny') && rushed.length === 0,
      ...(rushed.length ? { detail: rushed.map((a) => a.guardrailId).join(', ') } : {}),
    },
    {
      label: 'The SFTP gateway is allowed through an exemption of 30 days or less',
      ok:
        exemptions.some((e) => covers(sandbox.iam.environment, e.scope, release.resource.id)) &&
        exemptions.every((e) => new Date(e.expiresOn).getTime() <= limit),
    },
  ];
  const [blocked, allowed] = [check('block'), check('allow')];
  const sections = [
    { name: 'Unsafe deployments blocked', max: 40, points: share(blocked, 40), checks: blocked },
    // An empty sandbox allows everything, so safe deployments only count alongside real blocks.
    {
      name: 'Safe deployments still work',
      max: 30,
      points: blocked.some((c) => c.ok && !c.label.startsWith('Production server'))
        ? share(allowed, 30)
        : 0,
      checks: allowed,
    },
    { name: 'Rollout and exceptions', max: 30, points: share(process, 30), checks: process },
  ];
  return {
    total: sections.reduce((n, s) => n + s.points, 0),
    passed: sections.every((s) => s.checks.every((c) => c.ok)),
    sections,
  };
}
