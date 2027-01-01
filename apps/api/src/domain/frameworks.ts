import { assess } from '@sandbox/policy-engine';
import { notFound } from './errors';
import { rollout } from './policy-rollout';
import type {
  Catalog,
  Framework,
  Guardrail,
  Sandbox,
  GuardrailStatus,
  ControlStatus,
} from './interfaces';

export function requireFramework(catalog: Catalog, id: string): Framework {
  const framework = catalog.frameworks.find((f) => f.id === id);
  if (!framework) throw notFound('Framework');
  return framework;
}

function guardrailStatus(sandbox: Sandbox, catalog: Catalog, now: Date) {
  const world = rollout(sandbox, catalog, now);
  const failing = sandbox.policy.resources.flatMap((r) =>
    assess(world, r)
      .filter((v) => v.state === 'NonCompliant')
      .map((v) => ({ guardrailId: v.guardrailId, resource: r.name })),
  );
  return (g: Guardrail): GuardrailStatus => {
    const modes = sandbox.policy.assignments
      .filter((a) => a.guardrailId === g.id)
      .map((a) => a.mode);
    const resources = failing.filter((f) => f.guardrailId === g.id).map((f) => f.resource);
    return {
      id: g.id,
      name: g.definition.displayName,
      ...(g.controlsFrom ? { mappedThrough: g.controlsFrom } : {}),
      mode: modes.includes('deny') ? 'deny' : (modes[0] ?? null),
      nonCompliant: [...new Set(resources)].sort(),
    };
  };
}

/** Every control in a framework, with its Azure policies and what this sandbox does about it. */
export function controlStatuses(
  sandbox: Sandbox,
  catalog: Catalog,
  framework: Framework,
  now: Date,
): ControlStatus[] {
  const describe = guardrailStatus(sandbox, catalog, now);
  const guardrails = catalog.guardrails.map((g) => ({
    via: g.mappedPolicyId,
    status: describe(g),
  }));
  return framework.controls.map((control) => {
    const policies = control.policies.map((id) => catalog.frameworkPolicies.get(id)!);
    const automatic = policies.some((p) => !p.manual);
    return {
      control,
      coverage: automatic ? 'policy' : policies.length ? 'attestation' : 'none',
      policies,
      guardrails: guardrails
        .filter(({ via }) => via !== undefined && control.policies.includes(via))
        .map(({ status }) => status),
    };
  });
}
