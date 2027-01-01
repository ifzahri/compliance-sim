import { beforeEach, describe, expect, it } from 'vitest';
import { mapToScf } from '@sandbox/controls';
import { compose } from '../src/composition';
import { ROOT } from '../src/config';
import { scoreControls, secureScore } from '../src/domain/posture';
import { newSandbox } from '../src/domain/sandbox';
import { scoreAccess, scorePolicy } from '../src/domain/scoring';
import { loadCatalog } from '../src/infrastructure/file-catalog';
import { MemorySandboxRepository } from '../src/infrastructure/sandbox-repositories';
import { NOT_SECURITY, SECURITY_CONTROLS } from '../src/domain/constants';
import type { Sandbox } from '../src/domain/interfaces';

const catalog = loadCatalog(ROOT);
const { guardrails, scf } = catalog;
const iamSolution = catalog.access.solution;
const policySolution = catalog.policy.solution;
const scoreIam = (s: Readonly<Sandbox>) => scoreAccess(s, catalog);
const scoreGuardrails = (s: Readonly<Sandbox>) => scorePolicy(s, catalog, new Date());

let store: MemorySandboxRepository;
let app: ReturnType<typeof compose>;
beforeEach(() => {
  store = new MemorySandboxRepository(newSandbox(catalog));
  const emulator = { baseUrl: 'http://127.0.0.1:1', online: async () => false };
  app = compose({ catalog, sandboxes: store, emulator, allowedOrigins: ['http://127.0.0.1:5173'] });
});
type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
const call = async (method: Method, url: string, payload?: object) => {
  const res = await app.inject({ method, url, ...(payload ? { payload } : {}) });
  return {
    status: res.statusCode,
    body: res.headers['content-type']?.includes('json') ? res.json() : res.body,
  };
};
const ok = async (...args: Parameters<typeof call>) => {
  const res = await call(...args);
  expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
  return res.body;
};

describe('secure score', () => {
  it('places every guardrail in one control or leaves it out on purpose', () => {
    const placed = [...SECURITY_CONTROLS.flatMap((c) => c.guardrails), ...NOT_SECURITY];
    expect([...placed].sort()).toEqual(guardrails.map((g) => g.id).sort());
  });

  it('gives each control its points in proportion to what is healthy', () => {
    const control = { id: 'a', name: 'a', healthy: 1, total: 2 };
    expect(
      scoreControls([
        { ...control, max: 8 },
        { ...control, max: 2, healthy: 2 },
      ]),
    ).toBe(60);
    expect(scoreControls([])).toBe(0);
  });

  it('rises when access is fixed', async () => {
    const access = () =>
      secureScore(store.read(), catalog, new Date()).controls.find((c) => c.id === 'access')!;
    const before = access();
    await fixAccess();
    expect(access().healthy - before.healthy).toBe(14);
    expect(access().total).toBe(before.total);
  });
});

async function fixAccess() {
  for (const id of iamSolution.reference.remove) await ok('DELETE', `/api/iam/assignments/${id}`);
  for (const { principalId, role, scope } of iamSolution.reference.add)
    await ok('POST', '/api/iam/assignments', { principalId, role, scope });
}

describe('scenario 1: access review', () => {
  it('fails untouched', () => {
    const score = scoreIam(store.read());
    expect(score.passed).toBe(false);
    expect(
      score.sections[1]!.checks.every((c) => !c.ok),
      'every planted risk is real',
    ).toBe(true);
    expect(score.sections[2]!.checks.filter((c) => !c.ok)).toEqual([]);
  });

  it('passes with the reference solution', async () => {
    for (const f of iamSolution.findings)
      await ok('PUT', '/api/iam/findings', {
        assignmentId: f.assignmentId,
        category: f.categories[0],
        severity: f.severity[0],
        ...(scf ? { scfId: mapToScf(scf, { 'NIST 800-53 R5': f.nist })[0]!.scfId } : {}),
      });
    await fixAccess();
    const score = await ok('POST', '/api/iam/score');
    expect(
      score.sections.flatMap((s: { checks: { ok: boolean }[] }) => s.checks.filter((c) => !c.ok)),
    ).toEqual([]);
    expect(score).toMatchObject({ total: 100, passed: true });
  });

  it('fails when every assignment is deleted', async () => {
    for (const { id } of [...store.read().iam.environment.assignments])
      await ok('DELETE', `/api/iam/assignments/${id}`);
    const score = scoreIam(store.read());
    expect(score.sections[1]!.checks.every((c) => c.ok)).toBe(true);
    expect(score.passed).toBe(false);
  });

  it('fails when a fix introduces a new role administrator', async () => {
    await fixAccess();
    const scope = store.read().iam.environment.resources[0]!.id;
    await ok('POST', '/api/iam/assignments', { principalId: 'bima', role: 'Owner', scope });
    expect(scoreIam(store.read()).sections[1]!.checks.at(-1)).toMatchObject({
      ok: false,
      detail: 'Also: Bima Prasetyo',
    });
  });

  it('penalises findings against justified access', async () => {
    await ok('PUT', '/api/iam/findings', {
      assignmentId: 'ra-03',
      category: 'excessive-role',
      severity: 'high',
    });
    const before = scoreIam(store.read()).sections[0]!.points;
    await ok('PUT', '/api/iam/findings', {
      assignmentId: 'ra-01',
      category: 'excessive-role',
      severity: 'high',
    });
    expect(scoreIam(store.read()).sections[0]!.points).toBeLessThan(before);
  });
});

describe('scenario 2: guardrails', () => {
  const assign = (guardrailId: string, mode: string) =>
    ok('POST', '/api/policy/assignments', { guardrailId, scope: policySolution.scope, mode });
  const failed = () =>
    scoreGuardrails(store.read()).sections.flatMap((s) =>
      s.checks.filter((c) => !c.ok).map((c) => c.label),
    );

  it('fails untouched, with the approved release blocked', async () => {
    expect(scoreGuardrails(store.read())).toMatchObject({ passed: false });
    expect((await ok('POST', '/api/policy/deployments/release-sftp')).allowed).toBe(false);
  });

  it('passes with the reference solution', async () => {
    for (const id of policySolution.guardrails) {
      const { id: assignment } = await assign(id, 'audit');
      await ok('PATCH', `/api/policy/assignments/${assignment}`, { mode: 'deny' });
    }
    await ok('POST', '/api/policy/exemptions', policySolution.exemption);
    expect(failed()).toEqual([]);
    expect(scoreGuardrails(store.read())).toMatchObject({ total: 100, passed: true });
  });

  it('notices a deny that skipped audit', async () => {
    await assign(policySolution.guardrails[0]!, 'deny');
    expect(failed()).toContain('Every new deny policy was audited first');
  });

  it('notices when removing the old policy exposes production', async () => {
    await ok('DELETE', '/api/policy/assignments/pa-legacy');
    expect(failed()).toContain('Production server with its own public IP: blocked');
  });

  it('refuses deny on audit-only Microsoft policies', async () => {
    const auditOnly = guardrails.find((g) => !g.canDeny)!;
    const res = await call('POST', '/api/policy/assignments', {
      guardrailId: auditOnly.id,
      scope: policySolution.scope,
      mode: 'deny',
    });
    expect(res.status).toBe(400);
  });

  it('never blocks while in audit, including policies with a fixed deny', async () => {
    for (const g of guardrails.filter((x) => x.id !== 'network-no-nic-public-ip'))
      await assign(g.id, 'audit');
    await ok('POST', '/api/policy/exemptions', policySolution.exemption);
    const { deployments, resources } = await ok('GET', '/api/policy');
    for (const d of deployments.filter((x: { id: string }) => x.id !== 'nic-bad'))
      expect((await ok('POST', `/api/policy/deployments/${d.id}`)).allowed, d.id).toBe(true);
    expect(
      resources.some((r: { verdicts: { state: string }[] }) =>
        r.verdicts.some((v) => v.state === 'NonCompliant'),
      ),
    ).toBe(true);
  });
});

describe('api', () => {
  it('rejects bad input and unknown ids', async () => {
    expect(
      (await call('POST', '/api/iam/assignments', { principalId: 'ayu', role: 'Nope', scope: '/' }))
        .status,
    ).toBe(400);
    expect(
      (
        await call('POST', '/api/iam/assignments', {
          principalId: 'ayu',
          role: 'Reader',
          scope: '/nope',
        })
      ).status,
    ).toBe(400);
    expect((await call('DELETE', '/api/iam/assignments/nope')).status).toBe(404);
    expect((await call('POST', '/api/iam/check', {})).status).toBe(400);
  });

  it('tests an edited rule and reports evaluation errors', async () => {
    const url = '/api/policy/guardrails/storage-https-only/test';
    expect((await ok('POST', url)).every((r: { ok: boolean }) => r.ok)).toBe(true);
    const broken = { policyRule: { if: { field: 'name', nonsense: 1 }, then: { effect: 'deny' } } };
    expect((await ok('POST', url, broken))[0].error).toContain('nonsense');
  });

  it('does not expose the answers', async () => {
    const all = JSON.stringify([
      await ok('GET', '/api/iam'),
      await ok('GET', '/api/policy'),
      await ok('GET', '/api/meta'),
    ]);
    expect(all).not.toContain(iamSolution.findings[0]!.explanation);
    expect(all).not.toContain('"expect"');
  });

  it('does not name a check in the report before it passes', async () => {
    const report = await ok('GET', '/api/report');
    expect(report).toContain('not passed yet');
    expect(report).not.toContain('has no role assignments');
    expect(report).not.toContain('Storage account with public blobs: blocked');
  });

  it('reports an offline emulator, exports a report and resets', async () => {
    expect((await ok('GET', '/api/meta')).emulator.online).toBe(false);
    await ok('DELETE', '/api/iam/assignments/ra-04');
    expect(await ok('GET', '/api/report')).toContain('Removed Owner (ra-04)');
    await ok('POST', '/api/reset');
    expect(store.read().iam.environment.assignments).toHaveLength(25);
  });
});
