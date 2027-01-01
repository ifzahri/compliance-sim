export const STATUSES = [
  { id: 'NonCompliant', label: 'Non-compliant', color: 'var(--color-bad-icon)' },
  { id: 'Compliant', label: 'Compliant', color: 'var(--color-chart-good)' },
  { id: 'Exempt', label: 'Exempt', color: 'var(--color-info-icon)' },
  { id: 'NotCovered', label: 'Not covered', color: 'var(--color-chart-neutral)' },
] as const;

export const DOMAIN_STATUSES = STATUSES.filter((s) => s.id !== 'NotCovered');
