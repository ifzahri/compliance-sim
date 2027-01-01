import type { Verdict } from '@sandbox/policy-engine';
import type { Policy } from '../../gateway/interfaces';
import type { CheckRow, Status, DomainTotals } from './interfaces';

export function checkRows({ resources, guardrails }: Policy): CheckRow[] {
  const byId = new Map(guardrails.map((g) => [g.id, g]));
  return resources.flatMap((resource) =>
    resource.verdicts.flatMap((verdict) => {
      const guardrail = byId.get(verdict.guardrailId);
      return guardrail ? [{ resource, verdict, guardrail }] : [];
    }),
  );
}

/** A resource is as bad as its worst check. */
export function statusOf(verdicts: Verdict[]): Status {
  const has = (state: Verdict['state']) => verdicts.some((v) => v.state === state);
  if (has('NonCompliant')) return 'NonCompliant';
  if (has('Compliant')) return 'Compliant';
  return has('Exempt') ? 'Exempt' : 'NotCovered';
}

/**
 * Like Azure Policy, exempt resources count as compliant. Resources with no assigned guardrail are
 * left out, and there is no score when that leaves none.
 */
export function compliance(resources: { verdicts: Verdict[] }[]) {
  const counts: Record<Status, number> = {
    NonCompliant: 0,
    Compliant: 0,
    Exempt: 0,
    NotCovered: 0,
  };
  for (const { verdicts } of resources) counts[statusOf(verdicts)] += 1;
  const covered = resources.length - counts.NotCovered;
  const passing = counts.Compliant + counts.Exempt;
  return {
    counts,
    covered,
    passing,
    // Rounded down, so one failing resource never shows as 100%.
    percent: covered ? Math.floor((passing / covered) * 100) : null,
  };
}

/** One check counts once in each SCF domain its guardrail is linked to. */
export function totalsByDomain(rows: CheckRow[]): DomainTotals[] {
  const totals = new Map<string, DomainTotals>();
  for (const { verdict, guardrail } of rows) {
    const domains = new Set(guardrail.scf.map((l) => l.scfId.split('-')[0]!));
    for (const domain of domains.size ? domains : ['Unmapped']) {
      const entry = totals.get(domain) ?? { domain, NonCompliant: 0, Compliant: 0, Exempt: 0 };
      entry[verdict.state] += 1;
      totals.set(domain, entry);
    }
  }
  return [...totals.values()].sort(
    (a, b) => b.NonCompliant - a.NonCompliant || a.domain.localeCompare(b.domain),
  );
}
