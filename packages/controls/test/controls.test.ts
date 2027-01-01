import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nistToScf, normaliseNist } from '../src/index';
import { NIST } from '../src/constants';
import type { ScfCatalog } from '../src/interfaces';

const fake: ScfCatalog = {
  version: 'test',
  attribution: '',
  controls: [
    ['T-1', ['AC-06']],
    ['T-2', ['AC-06', 'AC-02(09)']],
    ['T-3', ['SC-07']],
  ].map(([id, ids]) => ({
    id: id as string,
    domain: 'T',
    domainName: 'Test',
    name: 'Test',
    description: '',
    mappings: { [NIST]: ids as string[] },
  })),
};

describe('NIST to SCF', () => {
  it('normalises both id styles', () => {
    expect(normaliseNist('AC-2(9)')).toBe('AC-02(09)');
    expect(normaliseNist('AC-02(09)')).toBe('AC-02(09)');
    expect(normaliseNist('SC-28')).toBe('SC-28');
  });

  it('joins and ranks by shared controls', () => {
    expect(nistToScf(fake, ['AC-6', 'AC-2(9)'])).toEqual([
      { scfId: 'T-2', via: ['NIST 800-53 R5 AC-06', 'NIST 800-53 R5 AC-02(09)'] },
      { scfId: 'T-1', via: ['NIST 800-53 R5 AC-06'] },
    ]);
  });

  it('does not confuse a control with its enhancement', () => {
    expect(nistToScf(fake, ['AC-2'])).toEqual([]);
  });
});

const local = 'data/scf/scf.json';
describe.skipIf(!existsSync(local))('real SCF release', () => {
  it('reproduces a row checked by hand in the source file', () => {
    const scf = JSON.parse(readFileSync(local, 'utf8')) as ScfCatalog;
    expect(nistToScf(scf, ['AC-2(9)']).map((l) => l.scfId)).toContain('IAC-21');
  });
});
