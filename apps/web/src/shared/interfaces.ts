import { type TONES } from './constants';

/** Light charts: plain elements, no charting library. Values are always also written as text. */

export interface Segment {
  label: string;
  value: number;
  color: string;
}

/**
 * The small Markdown subset used by our ticket files and evidence report: headings, paragraphs,
 * lists and tables, with bold, italic and code inline. Output is data, never HTML.
 */
export type Inline = string | { type: 'strong' | 'em' | 'code'; text: string };

export type Block =
  | { type: 'heading'; level: number; text: Inline[] }
  | { type: 'paragraph'; lines: Inline[][] }
  | { type: 'list'; ordered: boolean; items: Inline[][] }
  | { type: 'table'; head: Inline[][]; rows: Inline[][][] };

export interface Sort {
  key: string;
  down: boolean;
}

export interface Toast {
  id: number;
  text: string;
  bad: boolean;
}

export type Tone = keyof typeof TONES;
