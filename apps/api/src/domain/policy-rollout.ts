import { covers, scopeName } from '@sandbox/iam-engine';
import {
  assess,
  type Exemption,
  type Mode,
  type PolicyAssignment,
  type World,
} from '@sandbox/policy-engine';
import { findGuardrail } from './catalog';
import { conflict, invalid, notFound } from './errors';
import { addTo, nextId, record, requireKnownScope } from './sandbox';
import type { Catalog, Guardrail, Sandbox } from './interfaces';
import { DAY } from './constants';

export function requireGuardrail(catalog: Catalog, id: string): Guardrail {
  const guardrail = findGuardrail(catalog, id);
  if (!guardrail) throw notFound('Guardrail');
  return guardrail;
}

function requireAssignment(sandbox: Sandbox, id: string): PolicyAssignment {
  const assignment = sandbox.policy.assignments.find((a) => a.id === id);
  if (!assignment) throw notFound('Policy assignment');
  return assignment;
}

function requireMode(guardrail: Guardrail, mode: Mode): void {
  if (mode === 'deny' && !guardrail.canDeny) throw invalid('This policy only supports audit');
}

export function assignGuardrail(
  sandbox: Sandbox,
  catalog: Catalog,
  { guardrailId, scope, mode }: { guardrailId: string; scope: string; mode: Mode },
  now: Date,
): PolicyAssignment {
  const guardrail = requireGuardrail(catalog, guardrailId);
  const { assignments, log } = sandbox.policy;
  requireKnownScope(sandbox, catalog, scope);
  requireMode(guardrail, mode);
  if (assignments.some((a) => a.guardrailId === guardrailId && a.scope === scope))
    throw conflict('This guardrail is already assigned at that scope');

  const id = nextId(sandbox, 'pa');
  const assignment = { id, guardrailId, scope, mode, notScopes: [], history: [mode] };
  const where = scopeName(sandbox.iam.environment, scope);
  record(log, now, `Assigned "${guardrail.definition.displayName}" as ${mode} at ${where}`);
  return addTo(assignments, assignment);
}

export function changeMode(
  sandbox: Sandbox,
  catalog: Catalog,
  id: string,
  mode: Mode,
  now: Date,
): PolicyAssignment {
  const assignment = requireAssignment(sandbox, id);
  const guardrail = requireGuardrail(catalog, assignment.guardrailId);
  requireMode(guardrail, mode);
  if (mode !== assignment.mode) {
    assignment.mode = mode;
    addTo(assignment.history, mode);
    record(sandbox.policy.log, now, `Changed "${guardrail.definition.displayName}" to ${mode}`);
  }
  return assignment;
}

export function removeGuardrail(sandbox: Sandbox, catalog: Catalog, id: string, now: Date): void {
  const { policy } = sandbox;
  const { guardrailId, scope } = requireAssignment(sandbox, id);
  policy.assignments = policy.assignments.filter((a) => a.id !== id);
  policy.exemptions = policy.exemptions.filter((e) => e.assignmentId !== id);
  const { displayName } = requireGuardrail(catalog, guardrailId).definition;
  const where = scopeName(sandbox.iam.environment, scope);
  record(policy.log, now, `Removed assignment of "${displayName}" at ${where}`);
}

export function exempt(
  sandbox: Sandbox,
  catalog: Catalog,
  request: { assignmentId: string; scope: string; reason: string; days: number },
  now: Date,
): Exemption {
  const { assignmentId, scope, reason, days } = request;
  const { guardrailId } = requireAssignment(sandbox, assignmentId);
  requireKnownScope(sandbox, catalog, scope);
  const expiresOn = new Date(now.getTime() + days * DAY).toISOString();
  const exemption = { id: nextId(sandbox, 'ex'), assignmentId, scope, reason, expiresOn };
  const { displayName } = requireGuardrail(catalog, guardrailId).definition;
  const where = scopeName(sandbox.iam.environment, scope);
  const text = `Exempted ${where} from "${displayName}" for ${days} days: ${reason}`;
  record(sandbox.policy.log, now, text);
  return addTo(sandbox.policy.exemptions, exemption);
}

export function removeExemption(sandbox: Sandbox, id: string, now: Date): void {
  const { policy } = sandbox;
  const exemption = policy.exemptions.find((e) => e.id === id);
  if (!exemption) throw notFound('Exemption');
  policy.exemptions = policy.exemptions.filter((e) => e.id !== id);
  const where = scopeName(sandbox.iam.environment, exemption.scope);
  record(policy.log, now, `Removed the exemption for ${where}`);
}

/** The current rollout, in the form the policy engine evaluates. */
export function rollout(sandbox: Sandbox, catalog: Catalog, now: Date): World {
  return {
    covers: (scope, id) => covers(sandbox.iam.environment, scope, id),
    policy: (id) => requireGuardrail(catalog, id),
    assignments: sandbox.policy.assignments,
    exemptions: sandbox.policy.exemptions,
    now,
  };
}

export function tryDeployment(sandbox: Sandbox, catalog: Catalog, id: string, now: Date) {
  const deployment = catalog.policy.deployments.find((d) => d.id === id);
  if (!deployment) throw notFound('Deployment');
  const verdicts = assess(rollout(sandbox, catalog, now), deployment.resource);
  return { deployment, verdicts, allowed: !verdicts.some((v) => v.blocks) };
}
