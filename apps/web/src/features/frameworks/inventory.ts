import type { Framework, FrameworkControl } from '../../gateway/interfaces';
import { COVERAGE } from './constants';
import type { CoverageFilter } from './interfaces';

export function filterControls(
  controls: FrameworkControl[],
  { q, group, coverage }: { q: string; group: string; coverage: CoverageFilter },
): FrameworkControl[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return controls.filter((c) => {
    const text = [c.id, c.title, ...c.policies].join(' ').toLowerCase();
    return (
      (!group || c.group === group) &&
      (!coverage || (coverage === 'sandbox' ? c.guardrails > 0 : c.coverage === coverage)) &&
      words.every((w) => text.includes(w))
    );
  });
}

const cell = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;

export function toCsv(framework: Framework, controls: FrameworkControl[]): string {
  const head = [
    'Framework',
    'Control',
    'Title',
    'Group',
    'Azure coverage',
    'Azure policies',
    'Manual attestations',
    'Sandbox guardrails',
    'Assigned guardrails',
    'Non-compliant resources',
  ];
  const rows = controls.map((c) => [
    `${framework.name} ${framework.version}`,
    c.id,
    c.title,
    c.group,
    COVERAGE[c.coverage].label,
    c.policies.join('; '),
    c.attestations,
    c.guardrails,
    c.assigned,
    c.nonCompliant,
  ]);
  return [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

/** Trial mode first: compliance is reported, but nothing is blocked or changed. */
export function assignCommand(initiative: Framework['initiatives'][number]): string {
  const name = initiative.displayName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return [
    'az policy assignment create',
    `--name "${name}"`,
    `--display-name "${initiative.displayName}"`,
    `--policy-set-definition "${initiative.id}"`,
    '--scope "/subscriptions/<subscription-id>"',
    '--enforcement-mode DoNotEnforce',
    ...(initiative.needsIdentity ? ['--mi-system-assigned --location "<region>"'] : []),
  ].join(' ');
}
