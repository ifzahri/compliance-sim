import { evaluatePolicy } from './evaluate';
import type { ArmResource, Json, PolicyDefinition, Mode, Verdict, World } from './interfaces';

const effects = (p: PolicyDefinition): string[] =>
  p.policyRule.then.effect.startsWith('[')
    ? (p.parameters.effect?.allowedValues ?? []).map((v) => String(v).toLowerCase())
    : [p.policyRule.then.effect.toLowerCase()];

export const canDeny = (p: PolicyDefinition) => effects(p).includes('deny');

/**
 * How a rollout stage is expressed on a real assignment. Policies with a hard-coded deny have no
 * `effect` parameter, so their trial stage is `enforcementMode: DoNotEnforce`.
 */
export function assignmentSettings(p: PolicyDefinition, mode: Mode) {
  if (mode === 'deny' && !canDeny(p)) throw new Error(`${p.displayName} does not support deny`);
  if (p.policyRule.then.effect.startsWith('[')) {
    const allowed = p.parameters.effect?.allowedValues ?? [];
    const effect = allowed.find((v) => String(v).toLowerCase() === mode) as string;
    return { parameters: { effect } as Record<string, Json>, enforcementMode: 'Default' as const };
  }
  const trial = mode === 'audit' && effects(p)[0] === 'deny';
  return {
    parameters: {} as Record<string, Json>,
    enforcementMode: trial ? ('DoNotEnforce' as const) : ('Default' as const),
  };
}

/** Whether the policy says anything about this resource type. */
export function appliesTo(p: PolicyDefinition, type: string): boolean {
  const found: string[] = [];
  JSON.stringify(p.policyRule.if, (_, v) => {
    if (v && typeof v === 'object' && v.field === 'type') found.push(...[v.equals ?? v.in].flat());
    return v;
  });
  return found.length === 0 || found.some((t) => String(t).toLowerCase() === type.toLowerCase());
}

export function assess(world: World, resource: ArmResource): Verdict[] {
  return world.assignments.flatMap((a): Verdict[] => {
    if (!world.covers(a.scope, resource.id)) return [];
    if (a.notScopes.some((s) => world.covers(s, resource.id))) return [];
    const { definition, parameters } = world.policy(a.guardrailId);
    if (!appliesTo(definition, resource.type)) return [];
    const base = { assignmentId: a.id, guardrailId: a.guardrailId };
    const exempt = world.exemptions.some(
      (e) =>
        e.assignmentId === a.id &&
        new Date(e.expiresOn) > world.now &&
        world.covers(e.scope, resource.id),
    );
    if (exempt) return [{ ...base, state: 'Exempt', blocks: false }];
    const settings = assignmentSettings(definition, a.mode);
    const { matched, effect } = evaluatePolicy(definition, resource, {
      parameters: { ...parameters, ...settings.parameters },
    });
    return [
      {
        ...base,
        state: matched ? 'NonCompliant' : 'Compliant',
        blocks: matched && effect === 'deny' && settings.enforcementMode === 'Default',
      },
    ];
  });
}
