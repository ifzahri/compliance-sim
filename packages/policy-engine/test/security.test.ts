import { describe, expect, it } from 'vitest';
import { evaluatePolicy, matchesWildcard, type ArmResource, type Json } from '../src/index';

const resource: ArmResource = { id: '/x', type: 'A/b', name: 'a'.repeat(200) };
const run = (condition: Record<string, Json>) =>
  evaluatePolicy(
    { parameters: {}, policyRule: { if: condition, then: { effect: 'deny' } } },
    resource,
  );

describe('untrusted policy rules', () => {
  it('matches wildcards correctly', () => {
    for (const [p, v, ok] of [
      ['*', '', true],
      ['a*c', 'abbc', true],
      ['a*c', 'abb', false],
      ['*b*b', 'abab', true],
      ['', 'a', false],
      ['a.c', 'abc', false],
    ] as const)
      expect(matchesWildcard(p, v), `${p} ~ ${v}`).toBe(ok);
  });

  it('does not hang on hostile wildcards', () => {
    const started = performance.now();
    expect(run({ field: 'name', like: `${'*a'.repeat(60)}b` }).matched).toBe(false);
    expect(performance.now() - started).toBeLessThan(200);
  });

  it('stops combinatorial counts', () => {
    const value = Array.from({ length: 200 }, (_, i) => i);
    const nest = (depth: number): Record<string, Json> =>
      depth === 0
        ? { value: 1, equals: 1 }
        : { count: { value, name: `n${depth}`, where: nest(depth - 1) }, greater: 0 };
    expect(() => run(nest(4))).toThrow('too expensive');
  });

  it('stops deep nesting before the stack does', () => {
    let rule: Record<string, Json> = { value: 1, equals: 1 };
    for (let i = 0; i < 500; i++) rule = { not: rule };
    expect(() => run(rule)).toThrow('nested too deeply');
  });

  it('never resolves inherited object members', () => {
    expect(() => run({ field: 'name', constructor: 'x' })).toThrow('Unsupported');
    expect(() => run({ value: "[parameters('constructor')]", equals: 'x' })).toThrow('Missing');
    expect(run({ value: '[resourceGroup().constructor]', exists: 'true' }).matched).toBe(false);
    expect(run({ value: "[contains(resourceGroup(), 'toString')]", equals: true }).matched).toBe(
      false,
    );
  });
});
