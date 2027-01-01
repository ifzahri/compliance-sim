import type { Inline, Block } from './interfaces';
import { ENTITIES } from './constants';

/** Turns backslash escapes and the three entities the report writes back into characters. */
const unescape = (s: string) =>
  s.replace(/\\([\\`|[\]*!_])|&(?:amp|lt|gt);/g, (match, escaped) => escaped ?? ENTITIES[match]);

const TOKEN = /(\\.|`[^`]*`|\*\*(?:\\.|[^*\\])+\*\*|(?<![\w\\])_[^_]+_(?!\w))/;

export function inline(source: string): Inline[] {
  const out: Inline[] = [];
  let text = '';
  source.split(TOKEN).forEach((part, i) => {
    // Odd positions are tokens; an escape stays with the surrounding text.
    if (i % 2 === 0 || part.startsWith('\\')) {
      text += part;
      return;
    }
    if (text) out.push(unescape(text));
    text = '';
    if (part.startsWith('`')) out.push({ type: 'code', text: part.slice(1, -1) });
    else if (part.startsWith('**')) out.push({ type: 'strong', text: unescape(part.slice(2, -2)) });
    else out.push({ type: 'em', text: unescape(part.slice(1, -1)) });
  });
  if (text) out.push(unescape(text));
  return out;
}

const cells = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((c) => inline(c.trim()));

const HEADING = /^(#{1,6}) +(.*)$/;
const ITEM = /^(?:-|(\d+)\.) +(.*)$/;

export function parseMarkdown(source: string): Block[] {
  const lines = source.replaceAll('\r', '').split('\n');
  const blocks: Block[] = [];
  let at = 0;
  const startsBlock = (line: string) =>
    !line.trim() || HEADING.test(line) || ITEM.test(line) || line.startsWith('|');
  while (at < lines.length) {
    const line = lines[at]!;
    const heading = HEADING.exec(line);
    const item = ITEM.exec(line);
    if (!line.trim()) {
      at += 1;
    } else if (heading) {
      blocks.push({ type: 'heading', level: heading[1]!.length, text: inline(heading[2]!) });
      at += 1;
    } else if (line.startsWith('|')) {
      const rows: string[] = [];
      while (lines[at]?.startsWith('|')) rows.push(lines[at++]!);
      // The second row is the divider.
      blocks.push({ type: 'table', head: cells(rows[0]!), rows: rows.slice(2).map(cells) });
    } else if (item) {
      const ordered = item[1] !== undefined;
      const items: string[] = [];
      while (at < lines.length) {
        const next = ITEM.exec(lines[at]!);
        if (next && (next[1] !== undefined) === ordered) items.push(next[2]!);
        else if (/^\s+\S/.test(lines[at]!)) items[items.length - 1] += ` ${lines[at]!.trim()}`;
        else break;
        at += 1;
      }
      blocks.push({ type: 'list', ordered, items: items.map(inline) });
    } else {
      const text = [line];
      at += 1;
      while (at < lines.length && !startsBlock(lines[at]!)) text.push(lines[at++]!);
      // "**Label:** value" lines keep their breaks; wrapped prose is joined.
      const labelled = text.every((t) => t.startsWith('**'));
      blocks.push({ type: 'paragraph', lines: (labelled ? text : [text.join(' ')]).map(inline) });
    }
  }
  return blocks;
}
