import {
  assess,
  type ArmResource,
  type PolicyAssignment,
  type World,
} from '@sandbox/policy-engine';
import { scoreAccess } from './scoring';
import type { Catalog, Guardrail, Sandbox, SecurityControl, SecureScore } from './interfaces';
import { SECURITY_CONTROLS } from './constants';

/** How many of the resources each control looks at pass all of its guardrails. */
function resourceHealth(guardrails: Guardrail[], resources: ArmResource[], now: Date) {
  const controlOf = new Map(
    SECURITY_CONTROLS.flatMap((c) => c.guardrails.map((g) => [g, c.id] as const)),
  );
  const scored = guardrails.filter((g) => controlOf.has(g.id));
  const world: World = {
    covers: () => true,
    policy: (id) => scored.find((g) => g.id === id)!,
    assignments: scored.map((g): PolicyAssignment => ({
      id: g.id,
      guardrailId: g.id,
      scope: '',
      mode: 'audit',
      notScopes: [],
      history: ['audit'],
    })),
    exemptions: [],
    now,
  };
  const health = new Map(SECURITY_CONTROLS.map((c) => [c.id, { healthy: 0, total: 0 }]));
  for (const resource of resources) {
    const passes = new Map<string, boolean>();
    for (const v of assess(world, resource)) {
      const id = controlOf.get(v.guardrailId)!;
      passes.set(id, (passes.get(id) ?? true) && v.state !== 'NonCompliant');
    }
    for (const [id, ok] of passes) {
      const control = health.get(id)!;
      control.total += 1;
      if (ok) control.healthy += 1;
    }
  }
  return health;
}

/** Defender's sum: each control gives its points in proportion to what is healthy. */
export function scoreControls(controls: SecurityControl[]): number {
  const earned = controls.reduce((n, c) => n + (c.max * c.healthy) / c.total, 0);
  const possible = controls.reduce((n, c) => n + c.max, 0);
  return possible ? Math.round((100 * earned) / possible) : 0;
}

/**
 * A sandbox estimate modelled on Defender for Cloud's secure score. Unlike compliance, it checks
 * the guardrails against the existing resources whether or not they are assigned or exempted.
 */
export function secureScore(sandbox: Sandbox, catalog: Catalog, now: Date): SecureScore {
  const health = resourceHealth(catalog.guardrails, sandbox.policy.resources, now);
  const risk = scoreAccess(sandbox, catalog).sections.find((s) => s.name === 'Risk removed')!;
  const access = health.get('access')!;
  access.healthy += risk.checks.filter((c) => c.ok).length;
  access.total += risk.checks.length;

  // A control that looks at nothing is left out, as Defender does with "not applicable".
  const controls = SECURITY_CONTROLS.map(({ id, name, max }) => ({
    id,
    name,
    max,
    ...health.get(id)!,
  })).filter((c) => c.total > 0);
  return { percent: scoreControls(controls), controls };
}
