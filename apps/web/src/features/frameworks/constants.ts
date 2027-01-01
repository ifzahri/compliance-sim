import type { Coverage } from '../../gateway/interfaces';
import { type Tone } from '../../shared/interfaces';

export const EFFECTS: Record<string, string> = {
  audit: 'Audit',
  auditifnotexists: 'Audit if missing',
  deny: 'Deny',
  modify: 'Modify',
  deployifnotexists: 'Deploy if missing',
  manual: 'Manual',
};

export const COVERAGE: Record<Coverage, { label: string; tone: Tone }> = {
  policy: { label: 'Azure Policy', tone: 'good' },
  attestation: { label: 'Manual attestation', tone: 'warn' },
  none: { label: 'No Azure mapping', tone: 'neutral' },
};
