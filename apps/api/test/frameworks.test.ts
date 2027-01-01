import { beforeEach, describe, expect, it } from 'vitest';
import { FrameworkService } from '../src/application/framework-service';
import { PolicyService } from '../src/application/policy-service';
import { ROOT } from '../src/config';
import { newSandbox } from '../src/domain/sandbox';
import { loadCatalog } from '../src/infrastructure/file-catalog';
import { MemorySandboxRepository } from '../src/infrastructure/sandbox-repositories';

const catalog = loadCatalog(ROOT);
const { scope } = catalog.policy.solution;
const clock = () => new Date();
let frameworks: FrameworkService;
let policy: PolicyService;
beforeEach(() => {
  const sandboxes = new MemorySandboxRepository(newSandbox(catalog));
  frameworks = new FrameworkService(catalog, sandboxes, clock);
  policy = new PolicyService(catalog, sandboxes, clock);
});
const row = (framework: string, id: string) =>
  frameworks.controls(framework).find((c) => c.id === id)!;

describe('framework inventory', () => {
  it('has unique controls whose policies all exist', () => {
    expect(catalog.frameworks.map((f) => f.id)).toEqual(['cis-azure', 'nist-800-53', 'iso-27001']);
    for (const f of catalog.frameworks) {
      expect(new Set(f.controls.map((c) => c.id)).size, f.id).toBe(f.controls.length);
      for (const c of f.controls)
        for (const id of c.policies)
          expect(catalog.frameworkPolicies.has(id), `${f.id} ${c.id}`).toBe(true);
    }
  });

  it('lists every ISO Annex A control', () => {
    const ids = catalog.frameworks.find((f) => f.id === 'iso-27001')!.controls.map((c) => c.id);
    const theme = (n: number) => ids.filter((id) => id.startsWith(`A.${n}.`)).length;
    expect([5, 6, 7, 8].map(theme)).toEqual([37, 8, 14, 34]);
  });

  it('keeps ISO clause 8.2 apart from Annex A 8.2', () => {
    expect(row('iso-27001', '8.2').title).not.toBe(row('iso-27001', 'A.8.2').title);
    expect(row('iso-27001', '8.2').policies).not.toEqual(row('iso-27001', 'A.8.2').policies);
  });

  it('separates automatic checks from attestations and gaps', () => {
    expect(row('cis-azure', '4.1')).toMatchObject({
      coverage: 'policy',
      policies: ['Secure transfer to storage accounts should be enabled'],
    });
    expect(row('cis-azure', '3.3.7').coverage).toBe('none');
    const attested = frameworks.controls('nist-800-53').find((c) => c.coverage === 'attestation')!;
    expect(attested.policies).toEqual([]);
    expect(attested.attestations).toBeGreaterThan(0);
  });
});

describe('implementation in the sandbox', () => {
  const httpsOnly = () => frameworks.control('cis-azure', '4.1').guardrails;

  it('follows the rollout of a guardrail', () => {
    expect(httpsOnly()).toMatchObject([{ id: 'storage-https-only', mode: null, nonCompliant: [] }]);
    const { id } = policy.assign({ guardrailId: 'storage-https-only', scope, mode: 'audit' });
    expect(httpsOnly()[0]!.mode).toBe('audit');
    expect(row('cis-azure', '4.1').assigned).toBe(1);
    policy.changeMode(id, 'deny');
    expect(httpsOnly()[0]!.mode).toBe('deny');
  });

  it('names the resources that fail', () => {
    policy.assign({ guardrailId: 'storage-no-public-blob', scope, mode: 'audit' });
    const [guardrail] = frameworks.control('cis-azure', '4.6').guardrails;
    expect(guardrail!.nonCompliant).toContain('stpayprod');
  });

  it('says when a custom policy borrows its mapping', () => {
    const shown = catalog.frameworks.flatMap((f) =>
      f.controls.flatMap((c) => (c.policies.length ? frameworks.control(f.id, c.id) : [])),
    );
    const borrowed = shown.flatMap((c) => c.guardrails).filter((g) => g.mappedThrough);
    expect(borrowed.length).toBeGreaterThan(0);
    for (const g of borrowed)
      expect(catalog.guardrails.find((x) => x.id === g.id)!.source).toBe('Custom');
  });

  it('rejects unknown ids', () => {
    expect(() => frameworks.controls('nope')).toThrow('Framework');
    expect(() => frameworks.control('cis-azure', '99')).toThrow('Control');
  });
});
