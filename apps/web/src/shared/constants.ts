import type { LucideIcon } from 'lucide-react';
import { HardDrive, KeyRound, Database, Network, Boxes, Package, Cpu, Bot } from 'lucide-react';
import { type Tone } from './interfaces';

export const RESOURCES: [RegExp, LucideIcon][] = [
  [/storage/i, HardDrive],
  [/keyvault/i, KeyRound],
  [/sql/i, Database],
  [/network/i, Network],
  [/containerservice|managedclusters/i, Boxes],
  [/containerregistry/i, Package],
  [/compute/i, Cpu],
  [/managedidentity/i, Bot],
];

export const AREA_ICONS: Record<string, LucideIcon> = {
  storage: HardDrive,
  keyvault: KeyRound,
  network: Network,
  compute: Cpu,
  sql: Database,
  aks: Boxes,
};

/** Document headings start at h2, because the page already has its h1. */
export const HEADINGS = [
  ['h2', 'text-xl leading-6'],
  ['h3', 'pt-3 text-base leading-5'],
  ['h4', 'pt-1 text-sm'],
] as const;

export const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>' };

export const TONES = {
  neutral: 'bg-neutral text-muted',
  brand: 'bg-info-soft text-info-strong',
  good: 'bg-good-soft text-good-strong',
  bad: 'bg-bad-soft text-bad-strong',
  warn: 'bg-warn-soft text-warn-strong',
};

export const SEVERITY: Record<string, Tone> = {
  low: 'neutral',
  medium: 'warn',
  high: 'bad',
  critical: 'bad',
};
