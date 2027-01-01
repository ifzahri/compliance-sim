import { describe, expect, it } from 'vitest';
import type { Verdict } from '@sandbox/policy-engine';
import { compliance } from '../src/features/compliance/summary';
import { inline, parseMarkdown } from '../src/shared/parseMarkdown';

const resource = (...states: Verdict['state'][]) => ({
  verdicts: states.map((state) => ({ assignmentId: 'a', guardrailId: 'g', state, blocks: false })),
});

describe('compliance score', () => {
  it('counts a resource by its worst check and ignores uncovered ones', () => {
    const result = compliance([
      resource('Compliant', 'NonCompliant'),
      resource('Compliant'),
      resource('Exempt'),
      resource(),
    ]);
    expect(result.counts).toEqual({ NonCompliant: 1, Compliant: 1, Exempt: 1, NotCovered: 1 });
    expect(result.percent).toBe(66);
  });

  it('has no score when nothing is covered', () => {
    expect(compliance([resource()]).percent).toBeNull();
  });
});

describe('markdown', () => {
  it('reads headings, lists and labelled lines', () => {
    const blocks = parseMarkdown('# T\n\n**From:** A\n**To:** B\n\n1. one\n   more\n2. two\n\n- x');
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'paragraph', 'list', 'list']);
    expect(blocks[1]).toMatchObject({ lines: [expect.any(Array), expect.any(Array)] });
    expect(blocks[2]).toMatchObject({ ordered: true, items: [['one more'], ['two']] });
  });

  it('keeps escaped player text as plain text', () => {
    const [table] = parseMarkdown(
      '| Note |\n| --- |\n| a \\| b \\*\\*c\\*\\* &lt;img&gt; &amp;lt; |',
    );
    expect(table).toMatchObject({ rows: [[['a | b **c** <img> &lt;']]] });
  });

  it('formats bold, italic and code but leaves underscores in names', () => {
    expect(inline('_None._ `a_b` **x** sp_a_b')).toEqual([
      { type: 'em', text: 'None.' },
      ' ',
      { type: 'code', text: 'a_b' },
      ' ',
      { type: 'strong', text: 'x' },
      ' sp_a_b',
    ]);
  });
});
