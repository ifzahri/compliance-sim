import { describe, expect, it } from 'vitest';
import { ROOT } from '../src/config';
import { TENANT_SIZES } from '../src/domain/constants';
import type { TenantOptions } from '../src/domain/interfaces';
import { newSandbox } from '../src/domain/sandbox';
import { scoreAccess } from '../src/domain/scoring';
import { loadCatalog } from '../src/infrastructure/file-catalog';

const load = (size: TenantOptions['size'], seed = 'test') => loadCatalog(ROOT, { size, seed });
const sizes = Object.keys(TENANT_SIZES) as TenantOptions['size'][];

describe.each(sizes)('%s tenant', (size) => {
  const catalog = load(size);
  const { environment, solution } = catalog.access;

  it('has unique ids and only roles that exist', () => {
    for (const items of [environment.principals, environment.assignments, environment.resources]) {
      expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    }
    for (const a of environment.assignments) expect(catalog.roleIndex.has(a.role)).toBe(true);
  });

  it('is still solved by the reference solution', () => {
    const sandbox = newSandbox(catalog);
    const { remove, add } = solution.reference;
    const env = sandbox.iam.environment;
    env.assignments = [...env.assignments.filter((a) => !remove.includes(a.id)), ...add];
    const sections = scoreAccess(sandbox, catalog).sections.filter((s) => s.name !== 'Findings');
    expect(sections.flatMap((s) => s.checks).filter((c) => !c.ok)).toEqual([]);
  });
});

describe('generated background', () => {
  it('is the same for the same seed and differs for another', () => {
    const names = (seed: string) => load('medium', seed).access.environment.principals;
    expect(names('a')).toEqual(names('a'));
    expect(names('a')).not.toEqual(names('b'));
  });

  it('adds nothing when the size is none', () => {
    expect(load('none').access.environment.assignments).toHaveLength(25);
  });
});
