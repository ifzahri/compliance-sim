import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import guardrails from '../../../policies/guardrails.json';
import library from '../../../data/azure/policies.json';
import { evaluatePolicy, type ArmResource, type Json, type PolicyDefinition } from '../src/index';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const builtIns = new Map(library.policies.map((p) => [p.id, p as unknown as PolicyDefinition]));

interface Guardrail {
  id: string;
  area: string;
  builtIn?: string;
  custom?: string;
  parameters?: Record<string, Json>;
}

describe.each(guardrails as Guardrail[])('$id', (g) => {
  const policy: PolicyDefinition = g.builtIn
    ? builtIns.get(g.builtIn)!
    : read(g.custom!).properties;
  const samples: { good: ArmResource[]; bad: ArmResource[] } = read(
    `policies/tests/${g.area}/${g.id}.json`,
  );
  const run = (r: ArmResource) => evaluatePolicy(policy, r, { parameters: g.parameters }).matched;

  it('passes good samples', () => {
    for (const r of samples.good) expect(run(r), JSON.stringify(r.properties)).toBe(false);
  });
  it('flags bad samples', () => {
    for (const r of samples.bad) expect(run(r), JSON.stringify(r.properties)).toBe(true);
  });
});

describe('unsupported rules', () => {
  const resource: ArmResource = { id: '/x', type: 'A/b', name: 'x' };
  const policy = (condition: Record<string, Json>) => ({
    parameters: {},
    policyRule: { if: condition, then: { effect: 'deny' } },
  });
  it('fail loudly instead of looking compliant', () => {
    expect(() => evaluatePolicy(policy({ field: 'name', matchy: 'x' }), resource)).toThrow();
    expect(() => evaluatePolicy(policy({ value: "[guid('x')]", equals: 'x' }), resource)).toThrow();
    expect(() =>
      evaluatePolicy(policy({ value: "[parameters('x')]", equals: 1 }), resource),
    ).toThrow();
  });
});
