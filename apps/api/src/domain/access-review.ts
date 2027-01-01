import { scopeName, type Assignment } from '@sandbox/iam-engine';
import { conflict, invalid, notFound } from './errors';
import { addTo, nextId, record, requireKnownScope } from './sandbox';
import type { Catalog, Finding, Sandbox } from './interfaces';

export function assignRole(
  sandbox: Sandbox,
  catalog: Catalog,
  request: Pick<Assignment, 'principalId' | 'role' | 'scope'>,
  now: Date,
): Assignment {
  const { environment, log } = sandbox.iam;
  const { principalId, role, scope } = request;
  if (!catalog.roleIndex.has(role)) throw invalid('Unknown role');
  const principal = environment.principals.find((p) => p.id === principalId);
  if (!principal) throw invalid('Unknown principal');
  requireKnownScope(sandbox, catalog, scope);
  const same = (a: Assignment) =>
    a.principalId === principalId && a.role === role && a.scope === scope;
  if (environment.assignments.some(same)) throw conflict('This role assignment already exists');

  const assignment = { id: nextId(sandbox, 'new'), principalId, role, scope };
  addTo(environment.assignments, assignment);
  record(log, now, `Added ${role} for ${principal.name} at ${scopeName(environment, scope)}`);
  return assignment;
}

export function removeRole(sandbox: Sandbox, id: string, now: Date): Assignment {
  const { environment, removed, log } = sandbox.iam;
  const assignment = environment.assignments.find((a) => a.id === id);
  if (!assignment) throw notFound('Role assignment');
  addTo(removed, assignment);
  environment.assignments = environment.assignments.filter((a) => a.id !== id);
  const holder = environment.principals.find((p) => p.id === assignment.principalId)?.name;
  const where = scopeName(environment, assignment.scope);
  record(
    log,
    now,
    `Removed ${assignment.role} (${id}) from ${holder ?? 'a deleted principal'} at ${where}`,
  );
  return assignment;
}

export function recordFinding(sandbox: Sandbox, catalog: Catalog, finding: Finding): Finding {
  const { iam } = sandbox;
  const reviewed = [...iam.environment.assignments, ...iam.removed];
  if (!reviewed.some((a) => a.id === finding.assignmentId)) throw notFound('Role assignment');
  if (finding.scfId && !catalog.scf?.controls.some((c) => c.id === finding.scfId))
    throw invalid('Unknown SCF control');
  iam.findings = iam.findings.filter((f) => f.assignmentId !== finding.assignmentId);
  return addTo(iam.findings, finding);
}

export function deleteFinding(sandbox: Sandbox, assignmentId: string): void {
  sandbox.iam.findings = sandbox.iam.findings.filter((f) => f.assignmentId !== assignmentId);
}
